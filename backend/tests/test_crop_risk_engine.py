"""Unit tests for Phase 5 Crop Dew & Frost Risk Engine."""

from __future__ import annotations

import unittest
from datetime import datetime, timezone

from backend.risk_engine import evaluate_crop_risk, evaluate_crop_risk_series
from backend.shared.schemas import (
    FarmProfile,
    GeoLocation,
    OutdoorEnvironmentalReading,
)


def _make_farm(
    crop: str = "wheat",
    growth_stage: str = "vegetative",
) -> FarmProfile:
    return FarmProfile.model_validate(
        {
            "profile_id": "farm_test",
            "name": "Test Plot",
            "location": {"latitude": 26.85, "longitude": 80.95},
            "crop": crop,
            "growth_stage": growth_stage,
            "farm_size_acres": 5.0,
        }
    )


class TestCropRiskEngineScenarios(unittest.TestCase):
    def test_cold_clear_agricultural_night_with_light_wind(self) -> None:
        farm = _make_farm(crop="apple", growth_stage="bud_break")
        reading = OutdoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 5, 0, tzinfo=timezone.utc),
            temperature_2m_c=1.2,
            relative_humidity_2m=84.0,
            dew_point_2m_c=-1.1,
            wind_speed_10m_kmh=2.5,
            cloud_cover_pct=8.0,
            soil_temperature_0cm_c=1.4,
            crop_surface_temperature_c=None,
            source="open_meteo_forecast",
            data_quality="good",
        )
        result = evaluate_crop_risk(farm, reading)
        self.assertIn(result.frost_condition.level, ("high", "critical"))
        self.assertGreaterEqual(result.frost_condition.score, 65)
        self.assertEqual(result.crop_vulnerability.level, "critical")
        self.assertEqual(result.confidence, "medium")
        self.assertIn("2m", result.frost_condition.air_temp_not_leaf_temp_notice)
        self.assertTrue(
            any("surface temperature" in lim.lower() for lim in result.limitations)
        )
        self.assertTrue(
            any("orchard" in rec.title.lower() or "orchard" in rec.action.lower() for rec in result.recommendations)
        )

    def test_humid_night_comfortably_above_freezing(self) -> None:
        farm = _make_farm(crop="wheat", growth_stage="vegetative")
        reading = OutdoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 4, 30, tzinfo=timezone.utc),
            temperature_2m_c=15.0,
            relative_humidity_2m=93.0,
            dew_point_2m_c=13.9,
            wind_speed_10m_kmh=3.5,
            cloud_cover_pct=15.0,
            soil_temperature_0cm_c=14.8,
            source="open_meteo_forecast",
            data_quality="good",
        )
        result = evaluate_crop_risk(farm, reading)
        self.assertIn(result.dew_likelihood.level, ("high", "critical"))
        self.assertEqual(result.frost_condition.level, "low")
        self.assertEqual(result.dew_likelihood.dew_point_difference_c, 1.1)
        self.assertTrue(
            any("spray" in rec.title.lower() or "foliar" in rec.action.lower() for rec in result.recommendations)
        )

    def test_below_freezing_with_measured_crop_surface_temp_gives_high_confidence(self) -> None:
        farm = _make_farm(crop="potato", growth_stage="vegetative")
        reading = OutdoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 5, 30, tzinfo=timezone.utc),
            temperature_2m_c=0.4,
            relative_humidity_2m=88.0,
            dew_point_2m_c=-1.3,
            wind_speed_10m_kmh=3.0,
            cloud_cover_pct=10.0,
            soil_temperature_0cm_c=1.0,
            crop_surface_temperature_c=-1.6,
            source="sensor_reading",
            data_quality="good",
        )
        result = evaluate_crop_risk(farm, reading)
        self.assertEqual(result.frost_condition.level, "critical")
        self.assertEqual(result.confidence, "high")
        self.assertIn("measured crop-surface", result.frost_condition.explanation.lower())

    def test_missing_weather_variables_degrade_quality_and_confidence(self) -> None:
        farm = _make_farm(crop="mustard", growth_stage="flowering")
        reading = OutdoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 5, 0, tzinfo=timezone.utc),
            temperature_2m_c=6.0,
            relative_humidity_2m=86.0,
            dew_point_2m_c=None,
            wind_speed_10m_kmh=None,
            cloud_cover_pct=None,
            soil_temperature_0cm_c=None,
            source="open_meteo_forecast",
            data_quality="good",
        )
        result = evaluate_crop_risk(farm, reading)
        self.assertEqual(result.data_quality, "partial")
        self.assertEqual(result.confidence, "low")
        self.assertIsNone(result.dew_likelihood.dew_point_difference_c)
        self.assertTrue(
            any("missing optional" in lim.lower() for lim in result.limitations)
        )

    def test_crop_specific_vulnerability_differs_between_crops(self) -> None:
        reading = OutdoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 5, 0, tzinfo=timezone.utc),
            temperature_2m_c=2.2,
            relative_humidity_2m=80.0,
            dew_point_2m_c=-0.9,
            wind_speed_10m_kmh=4.0,
            cloud_cover_pct=12.0,
            source="open_meteo_forecast",
            data_quality="good",
        )
        hardy_wheat = evaluate_crop_risk(
            _make_farm(crop="wheat", growth_stage="vegetative"), reading
        )
        tender_apple = evaluate_crop_risk(
            _make_farm(crop="apple", growth_stage="flowering"), reading
        )
        self.assertNotEqual(
            hardy_wheat.crop_vulnerability.notes,
            tender_apple.crop_vulnerability.notes,
        )
        self.assertEqual(tender_apple.crop_vulnerability.level, "critical")

    def test_series_evaluation_produces_aligned_hourly_timeline(self) -> None:
        farm = _make_farm(crop="wheat", growth_stage="vegetative")
        readings = [
            OutdoorEnvironmentalReading(
                timestamp=datetime(2026, 12, 17, h, 0, tzinfo=timezone.utc),
                temperature_2m_c=14.0 - h,
                relative_humidity_2m=60.0 + h * 5.0,
                dew_point_2m_c=6.0,
                wind_speed_10m_kmh=5.0,
                cloud_cover_pct=20.0,
                source="open_meteo_forecast",
                data_quality="good",
            )
            for h in range(1, 5)
        ]
        bundle = evaluate_crop_risk_series(farm, readings, spot_index=2)
        self.assertEqual(len(bundle.hourly_timeline), 4)
        self.assertEqual(
            bundle.assessment.timestamp,
            readings[2].timestamp,
        )


if __name__ == "__main__":
    unittest.main()
