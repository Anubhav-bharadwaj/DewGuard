"""Validation tests for shared Pydantic v2 contracts and environmental bounds."""

from __future__ import annotations

import unittest
from datetime import datetime, timezone

from pydantic import ValidationError

from backend.indoor_engine.condensation import compute_condensation_margin_c
from backend.risk_engine.dew import compute_dew_point_difference_c
from backend.shared.recommendations import build_recommendation
from backend.shared.schemas import (
    AlertRecord,
    CondensationAssessment,
    CropRiskAssessmentResponse,
    CropVulnerabilityAssessment,
    DewLikelihoodAssessment,
    FarmProfile,
    FrostConditionAssessment,
    GeoLocation,
    IndoorEnvironmentalReading,
    IndoorPropertyProfile,
    IndoorRiskAssessmentResponse,
    IndoorRoomConfig,
    MeasurementValue,
    MouldConduciveAssessment,
    OutdoorEnvironmentalReading,
    RiskHistoryRecord,
)
from backend.shared.scoring import clamp_score, score_to_interface_level
from backend.shared.validation import (
    celsius_to_fahrenheit,
    fahrenheit_to_celsius,
    validate_coordinates,
    validate_humidity_pct,
)


class TestValidationHelpers(unittest.TestCase):
    def test_temperature_unit_conversions(self) -> None:
        self.assertEqual(celsius_to_fahrenheit(0.0), 32.0)
        self.assertEqual(celsius_to_fahrenheit(20.0), 68.0)
        self.assertEqual(fahrenheit_to_celsius(32.0), 0.0)
        self.assertEqual(fahrenheit_to_celsius(68.0), 20.0)

    def test_coordinate_and_humidity_bounds(self) -> None:
        self.assertEqual(validate_coordinates(26.8467, 80.9462), (26.8467, 80.9462))
        self.assertEqual(validate_humidity_pct(72.0), 72.0)

        with self.assertRaises(ValueError):
            validate_coordinates(95.0, 80.0)
        with self.assertRaises(ValueError):
            validate_coordinates(26.0, -185.0)
        with self.assertRaises(ValueError):
            validate_humidity_pct(104.0)

    def test_scoring_helpers(self) -> None:
        self.assertEqual(clamp_score(-10), 0)
        self.assertEqual(clamp_score(135), 100)
        self.assertEqual(score_to_interface_level(10), "low")
        self.assertEqual(score_to_interface_level(35), "moderate")
        self.assertEqual(score_to_interface_level(68), "high")
        self.assertEqual(score_to_interface_level(82), "critical")


class TestProfileContracts(unittest.TestCase):
    def test_valid_farm_profile_matches_blueprint_shape(self) -> None:
        farm = FarmProfile(
            profile_id="farm_001",
            name="Demo Farm",
            location=GeoLocation(latitude=26.8467, longitude=80.9462),
            crop="wheat",
            growth_stage="vegetative",
            farm_size_acres=5.0,
        )
        self.assertEqual(farm.profile_id, "farm_001")
        self.assertEqual(farm.location.latitude, 26.8467)

    def test_rejects_invalid_farm_size_or_extra_fields(self) -> None:
        with self.assertRaises(ValidationError):
            FarmProfile(
                profile_id="farm_002",
                name="Invalid Farm",
                location=GeoLocation(latitude=26.8, longitude=80.9),
                crop="wheat",
                growth_stage="vegetative",
                farm_size_acres=0.0,
            )

        with self.assertRaises(ValidationError):
            FarmProfile.model_validate(
                {
                    "profile_id": "farm_003",
                    "name": "Extra Key Farm",
                    "location": {"latitude": 26.8, "longitude": 80.9},
                    "crop": "wheat",
                    "growth_stage": "vegetative",
                    "farm_size_acres": 4.0,
                    "unexpected": True,
                }
            )

    def test_valid_indoor_property_with_missing_surface_temp(self) -> None:
        home = IndoorPropertyProfile(
            profile_id="home_001",
            property_name="Demo Home",
            rooms=[
                IndoorRoomConfig(
                    room_id="bedroom_1",
                    room_name="North Bedroom",
                    room_type="bedroom",
                    temperature_c=17.0,
                    relative_humidity=72.0,
                    surface_temperature_c=None,
                )
            ],
        )
        self.assertIsNone(home.rooms[0].surface_temperature_c)


class TestEnvironmentalReadingContracts(unittest.TestCase):
    def test_outdoor_reading_normalizes_naive_timestamp_and_spread(self) -> None:
        reading = OutdoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 5, 30),
            temperature_2m_c=6.4,
            relative_humidity_2m=89.0,
            dew_point_2m_c=4.7,
            wind_speed_10m_kmh=4.2,
            cloud_cover_pct=14.0,
            precipitation_mm=0.0,
            soil_temperature_0cm_c=8.2,
            source="open_meteo_forecast",
            data_quality="good",
        )
        self.assertEqual(reading.timestamp.tzinfo, timezone.utc)
        self.assertEqual(compute_dew_point_difference_c(reading), 1.7)

    def test_rejects_dew_point_higher_than_air_temperature(self) -> None:
        with self.assertRaises(ValidationError):
            OutdoorEnvironmentalReading(
                timestamp=datetime(2026, 12, 17, 5, 30, tzinfo=timezone.utc),
                temperature_2m_c=6.0,
                relative_humidity_2m=90.0,
                dew_point_2m_c=9.0,
                source="manual_entry",
                data_quality="partial",
            )

    def test_indoor_condensation_margin_handles_missing_surface_probe(self) -> None:
        with_surface = IndoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 5, 0, tzinfo=timezone.utc),
            temperature_c=17.2,
            relative_humidity=74.0,
            dew_point_c=12.5,
            surface_temperature_c=11.8,
            source="sensor_reading",
            data_quality="good",
        )
        without_surface = IndoorEnvironmentalReading(
            timestamp=datetime(2026, 12, 17, 5, 0, tzinfo=timezone.utc),
            temperature_c=20.4,
            relative_humidity=68.0,
            dew_point_c=14.3,
            surface_temperature_c=None,
            source="sensor_reading",
            data_quality="partial",
        )
        self.assertEqual(compute_condensation_margin_c(with_surface, 12.5), -0.7)
        self.assertIsNone(compute_condensation_margin_c(without_surface, 14.3))

    def test_measurement_value_carries_provenance(self) -> None:
        mv = MeasurementValue(
            value=89.0,
            unit="%",
            timestamp=datetime(2026, 12, 17, 5, 0, tzinfo=timezone.utc),
            source="demo",
            quality="good",
        )
        self.assertEqual(mv.unit, "%")
        self.assertEqual(mv.source, "demo")


class TestAssessmentAndHistoryContracts(unittest.TestCase):
    def test_crop_and_indoor_assessment_responses_serialize(self) -> None:
        rec = build_recommendation(
            rec_id="rec-1",
            title="Delay morning spraying",
            action="Wait until surface moisture evaporates after sunrise.",
            priority="moderate",
            module="crop",
        )
        crop_resp = CropRiskAssessmentResponse(
            profile_id="farm_001",
            timestamp=datetime(2026, 12, 17, 5, 30, tzinfo=timezone.utc),
            source="demo",
            data_quality="good",
            confidence="illustrative",
            dew_likelihood=DewLikelihoodAssessment(
                score=68,
                level="high",
                explanation="Air is approaching saturation.",
                dew_point_difference_c=1.7,
            ),
            frost_condition=FrostConditionAssessment(
                score=35,
                level="moderate",
                explanation="Available indicators do not strongly suggest freezing exposure.",
            ),
            crop_vulnerability=CropVulnerabilityAssessment(
                level="moderate",
                crop="wheat",
                growth_stage="vegetative",
                notes="Monitor morning leaf drying.",
            ),
            recommendations=[rec],
            limitations=["Air temperature at 2m is not crop-leaf temperature."],
        )
        self.assertEqual(crop_resp.dew_likelihood.score, 68)

        indoor_resp = IndoorRiskAssessmentResponse(
            profile_id="home_001",
            room_id="bedroom_1",
            timestamp=datetime(2026, 12, 17, 5, 30, tzinfo=timezone.utc),
            source="manual_entry",
            data_quality="partial",
            confidence="low",
            condensation_risk=CondensationAssessment(
                score=74,
                level="high",
                surface_measurement_available=False,
                condensation_margin_c=None,
                explanation="Estimated from room RH and dew point without surface probe.",
            ),
            mould_conducive_conditions=MouldConduciveAssessment(
                score=45,
                level="moderate",
                duration_factor="insufficient_history",
                explanation="Requires multi-hour elevated humidity history.",
            ),
            recommendations=[],
            limitations=["Surface temperature probe is unavailable."],
        )
        self.assertFalse(indoor_resp.condensation_risk.surface_measurement_available)

    def test_history_and_alert_contracts(self) -> None:
        hist = RiskHistoryRecord(
            profile_id="home_001",
            timestamp=datetime(2026, 12, 17, 20, 0, tzinfo=timezone.utc),
            risk_type="condensation",
            score=62,
            level="high",
            confidence="medium",
            source="manual_entry",
            module="indoor",
        )
        alert = AlertRecord(
            alert_id="alert_01",
            profile_id="farm_001",
            title="Near-Freezing Radiative Cooling",
            category="crop_frost",
            module="crop",
            severity="critical",
            location_name="East Ridge Orchard",
            timestamp=datetime(2026, 12, 17, 5, 15, tzinfo=timezone.utc),
            description="Overnight air minimum approached freezing under clear skies.",
            recommended_action="Verify bud temperature on site.",
            source="demo",
            acknowledged=False,
        )
        self.assertEqual(hist.module, "indoor")
        self.assertEqual(alert.category, "crop_frost")


if __name__ == "__main__":
    unittest.main()
