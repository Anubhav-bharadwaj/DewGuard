"""Phase 11 scientific validation, extreme-boundary, and failure-mode tests."""

from __future__ import annotations

import unittest
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx

from backend.api import create_app
from backend.indoor_engine import calculate_dew_point_c, evaluate_indoor_risk
from backend.risk_engine import evaluate_crop_risk
from backend.services.database_service import DatabaseServiceError, LocalDatabaseService
from backend.services.weather_service import OpenMeteoWeatherService
from backend.shared.schemas import (
    FarmProfile,
    GeoLocation,
    IndoorEnvironmentalReading,
    OutdoorEnvironmentalReading,
)


class _BrokenDatabase(LocalDatabaseService):
    def save_profile(self, profile: Any) -> Any:
        raise DatabaseServiceError(
            "Simulated DynamoDB outage.",
            code="DYNAMODB_WRITE_ERROR",
            status_code=502,
        )


class TestScientificValidationMatrix(unittest.TestCase):
    """Covers all 8 scientific validation scenarios from Blueprint Section 14.3."""

    def test_magnus_dew_point_matches_published_reference_points(self) -> None:
        # Reference pairs (T°C, RH%) -> established dew point (°C) within ±0.25°C
        reference_cases = [
            (0.0, 80.0, -3.05),
            (10.0, 70.0, 4.77),
            (20.0, 50.0, 9.27),
            (25.0, 60.0, 16.68),
            (30.0, 85.0, 27.18),
            (17.2, 74.0, 12.53),
        ]
        for temp_c, rh, expected_dp in reference_cases:
            computed = calculate_dew_point_c(temp_c, rh)
            self.assertAlmostEqual(
                computed,
                expected_dp,
                delta=0.25,
                msg=f"Dew point mismatch for T={temp_c}, RH={rh}",
            )

    def test_scenario_1_and_3_cold_clear_and_below_freezing_agricultural_nights(self) -> None:
        farm = FarmProfile(
            profile_id="sci_farm_1",
            name="Validation Orchard",
            location=GeoLocation(latitude=31.10, longitude=77.17),
            crop="apple",
            growth_stage="bud_break",
            farm_size_acres=4.0,
        )
        # Cold clear night near freezing (1.0°C, 5% cloud, 2 km/h wind)
        near_freezing = OutdoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 5, 0, tzinfo=timezone.utc),
            temperature_2m_c=1.0,
            relative_humidity_2m=84.0,
            dew_point_2m_c=-1.4,
            wind_speed_10m_kmh=2.0,
            cloud_cover_pct=5.0,
            soil_temperature_0cm_c=1.2,
            source="open_meteo_forecast",
            data_quality="good",
        )
        res_near = evaluate_crop_risk(farm, near_freezing)
        self.assertIn(res_near.frost_condition.level, ("high", "critical"))
        self.assertIn("2m", res_near.frost_condition.air_temp_not_leaf_temp_notice)

        # Below-freezing night (-3.5°C)
        below_freezing = near_freezing.model_copy(
            update={"temperature_2m_c": -3.5, "dew_point_2m_c": -5.0}
        )
        res_below = evaluate_crop_risk(farm, below_freezing)
        self.assertEqual(res_below.frost_condition.level, "critical")
        self.assertGreaterEqual(res_below.frost_condition.score, 80)

    def test_scenario_2_humid_night_comfortably_above_freezing(self) -> None:
        farm = FarmProfile(
            profile_id="sci_farm_2",
            name="Humid Wheat Field",
            location=GeoLocation(latitude=26.85, longitude=80.95),
            crop="wheat",
            growth_stage="vegetative",
            farm_size_acres=8.0,
        )
        reading = OutdoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 4, 30, tzinfo=timezone.utc),
            temperature_2m_c=16.5,
            relative_humidity_2m=92.0,
            dew_point_2m_c=15.2,
            wind_speed_10m_kmh=3.0,
            cloud_cover_pct=15.0,
            source="open_meteo_forecast",
            data_quality="good",
        )
        res = evaluate_crop_risk(farm, reading)
        self.assertIn(res.dew_likelihood.level, ("high", "critical"))
        self.assertEqual(res.frost_condition.level, "low")

    def test_scenario_4_missing_crop_surface_temp_disclosed(self) -> None:
        farm = FarmProfile(
            profile_id="sci_farm_4",
            name="No Surface Probe Plot",
            location=GeoLocation(latitude=26.85, longitude=80.95),
            crop="potato",
            growth_stage="vegetative",
            farm_size_acres=5.0,
        )
        reading = OutdoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 5, 0, tzinfo=timezone.utc),
            temperature_2m_c=3.0,
            relative_humidity_2m=85.0,
            dew_point_2m_c=0.7,
            wind_speed_10m_kmh=4.0,
            cloud_cover_pct=10.0,
            crop_surface_temperature_c=None,
            source="open_meteo_forecast",
            data_quality="good",
        )
        res = evaluate_crop_risk(farm, reading)
        self.assertNotEqual(res.confidence, "high")
        self.assertTrue(
            any("not measured" in lim.lower() for lim in res.limitations)
        )

    def test_scenario_5_and_6_indoor_warm_surface_vs_cold_window(self) -> None:
        base = datetime(2026, 12, 17, 0, 0, tzinfo=timezone.utc)
        # Warm surface despite 76% RH: T=22.0, RH=76% -> dew point ~17.6°C, surface 21.5°C (+3.9°C margin)
        warm_history = [
            IndoorEnvironmentalReading(
                timestamp=base + timedelta(hours=h),
                temperature_c=22.0,
                relative_humidity=76.0,
                surface_temperature_c=21.5 if h == 5 else None,
                source="sensor_reading",
                data_quality="good",
            )
            for h in range(6)
        ]
        warm_res = evaluate_indoor_risk("home_sci", "r_warm", "living_room", warm_history)
        self.assertEqual(warm_res.assessment.condensation_risk.level, "low")

        # Cold window close to dew point (+0.3°C margin)
        cold_close_history = [
            IndoorEnvironmentalReading(
                timestamp=base + timedelta(hours=h),
                temperature_c=18.0,
                relative_humidity=70.0,
                surface_temperature_c=12.7 if h == 5 else None,  # DP ~12.4°C
                source="sensor_reading",
                data_quality="good",
            )
            for h in range(6)
        ]
        cold_res = evaluate_indoor_risk("home_sci", "r_cold", "bedroom", cold_close_history)
        self.assertEqual(cold_res.assessment.condensation_risk.level, "high")

    def test_scenario_7_and_8_short_spike_vs_multi_day_elevated_humidity(self) -> None:
        base = datetime(2026, 12, 15, 0, 0, tzinfo=timezone.utc)
        # 24 readings with only 1 short spike
        spike_history = [
            IndoorEnvironmentalReading(
                timestamp=base + timedelta(hours=h),
                temperature_c=20.0,
                relative_humidity=82.0 if h == 23 else 54.0,
                surface_temperature_c=19.0 if h == 23 else None,
                source="sensor_reading",
                data_quality="good",
            )
            for h in range(24)
        ]
        spike_res = evaluate_indoor_risk("home_sci", "r_spike", "kitchen", spike_history)
        self.assertEqual(
            spike_res.assessment.mould_conducive_conditions.duration_factor,
            "short_humidity_spike",
        )
        self.assertNotIn(
            spike_res.assessment.mould_conducive_conditions.level,
            ("high", "critical"),
        )

        # Multi-day (72h) repeated elevated humidity >=72% RH
        multiday_history = [
            IndoorEnvironmentalReading(
                timestamp=base + timedelta(hours=h),
                temperature_c=17.5,
                relative_humidity=74.0 if h % 3 != 0 else 71.0,
                surface_temperature_c=13.0 if h == 71 else None,
                source="sensor_reading",
                data_quality="good",
            )
            for h in range(72)
        ]
        multiday_res = evaluate_indoor_risk(
            "home_sci", "r_multi", "basement", multiday_history
        )
        self.assertEqual(multiday_res.assessment.mould_conducive_conditions.level, "critical")
        self.assertEqual(
            multiday_res.assessment.mould_conducive_conditions.duration_factor,
            "repeated_elevated_humidity",
        )
        # Ensure we never claim biological mould detection or calibrated probability
        combined_text = " ".join(
            [
                multiday_res.assessment.mould_conducive_conditions.explanation,
                *multiday_res.assessment.limitations,
            ]
        ).lower()
        self.assertIn("not confirmed biological mould", combined_text)
        self.assertIn("not calibrated", combined_text)


class TestExtremeBoundariesAndFailureModes(unittest.TestCase):
    """Covers extreme bounds, invalid timestamps, API timeouts, and DB outages."""

    def test_extreme_environmental_boundaries_keep_scores_within_0_to_100(self) -> None:
        farm = FarmProfile(
            profile_id="ext_farm",
            name="Extreme Plot",
            location=GeoLocation(latitude=-89.9, longitude=179.9),
            crop="unknown_crop",
            growth_stage="harvest_ready",
            farm_size_acres=1.0,
        )
        freezing_extreme = OutdoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 0, 0, tzinfo=timezone.utc),
            temperature_2m_c=-60.0,
            relative_humidity_2m=100.0,
            dew_point_2m_c=-60.0,
            wind_speed_10m_kmh=0.0,
            cloud_cover_pct=0.0,
            soil_temperature_0cm_c=-40.0,
            crop_surface_temperature_c=-60.0,
            source="manual_entry",
            data_quality="good",
        )
        res_cold = evaluate_crop_risk(farm, freezing_extreme)
        self.assertGreaterEqual(res_cold.dew_likelihood.score, 0)
        self.assertLessEqual(res_cold.dew_likelihood.score, 100)
        self.assertGreaterEqual(res_cold.frost_condition.score, 0)
        self.assertLessEqual(res_cold.frost_condition.score, 100)

        hot_extreme = OutdoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 12, 0, tzinfo=timezone.utc),
            temperature_2m_c=60.0,
            relative_humidity_2m=0.0,
            dew_point_2m_c=-20.0,
            wind_speed_10m_kmh=250.0,
            cloud_cover_pct=100.0,
            source="manual_entry",
            data_quality="good",
        )
        res_hot = evaluate_crop_risk(farm, hot_extreme)
        self.assertGreaterEqual(res_hot.dew_likelihood.score, 0)
        self.assertLessEqual(res_hot.dew_likelihood.score, 100)

        # Indoor 0% RH guard does not raise math domain error
        self.assertIsInstance(calculate_dew_point_c(25.0, 0.0), float)

    def test_api_handles_invalid_timestamp_timeout_and_database_outage(self) -> None:
        def timeout_handler(_request: httpx.Request) -> httpx.Response:
            raise httpx.ReadTimeout("Simulated Open-Meteo timeout")

        timeout_weather = OpenMeteoWeatherService(
            client_factory=lambda: httpx.Client(
                transport=httpx.MockTransport(timeout_handler)
            )
        )
        app = create_app(
            weather_service=timeout_weather,
            db_service=_BrokenDatabase(),
        )
        client = app.test_client()

        weather_res = client.get("/weather?lat=26.85&lon=80.95")
        self.assertEqual(weather_res.status_code, 504)
        self.assertEqual(weather_res.get_json()["error"]["code"], "WEATHER_TIMEOUT")

        bad_ts_res = client.post(
            "/indoor-risk",
            json={
                "profile_id": "h1",
                "room_id": "r1",
                "room_type": "bedroom",
                "history": [
                    {
                        "timestamp": "not-a-timestamp",
                        "temperature_c": 18.0,
                        "relative_humidity": 65.0,
                        "source": "manual_entry",
                        "data_quality": "good",
                    }
                ],
            },
        )
        self.assertEqual(bad_ts_res.status_code, 422)

        db_fail_res = client.post(
            "/profiles",
            json={
                "profile_id": "f_fail",
                "name": "DB Failure Test",
                "location": {"latitude": 26.85, "longitude": 80.95},
                "crop": "wheat",
                "growth_stage": "vegetative",
                "farm_size_acres": 2.0,
            },
        )
        self.assertEqual(db_fail_res.status_code, 502)
        self.assertEqual(
            db_fail_res.get_json()["error"]["code"], "DYNAMODB_WRITE_ERROR"
        )


if __name__ == "__main__":
    unittest.main()
