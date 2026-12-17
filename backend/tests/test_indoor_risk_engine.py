"""Unit tests for Phase 6 Indoor Condensation & Mould-Conducive Engine."""

from __future__ import annotations

import unittest
from datetime import datetime, timedelta, timezone

from backend.indoor_engine import calculate_dew_point_c, evaluate_indoor_risk
from backend.shared.schemas import IndoorEnvironmentalReading


def _make_history(
    rh_values: list[float],
    *,
    temp_c: float = 18.0,
    surface_temp_c: float | None = 16.0,
) -> list[IndoorEnvironmentalReading]:
    base = datetime(2026, 12, 17, 0, 0, tzinfo=timezone.utc)
    return [
        IndoorEnvironmentalReading(
            timestamp=base + timedelta(hours=idx),
            temperature_c=temp_c,
            relative_humidity=rh,
            surface_temperature_c=surface_temp_c if idx == len(rh_values) - 1 else None,
            source="sensor_reading",
            data_quality="good",
        )
        for idx, rh in enumerate(rh_values)
    ]


class TestIndoorRiskEngine(unittest.TestCase):
    def test_magnus_dew_point_accuracy_against_known_values(self) -> None:
        self.assertAlmostEqual(calculate_dew_point_c(20.0, 50.0), 9.27, delta=0.2)
        self.assertAlmostEqual(calculate_dew_point_c(17.2, 74.0), 12.53, delta=0.2)
        self.assertAlmostEqual(calculate_dew_point_c(21.0, 76.0), 16.61, delta=0.2)

    def test_high_humidity_with_warm_surfaces_has_low_condensation_risk(self) -> None:
        # 21°C, 76% RH -> dew point ~16.6°C; surface 21.0°C -> +4.4°C margin
        history = _make_history(
            [62.0, 64.0, 66.0, 68.0, 72.0, 76.0],
            temp_c=21.0,
            surface_temp_c=21.0,
        )
        res = evaluate_indoor_risk("home_001", "living_1", "living_room", history)
        self.assertEqual(res.assessment.condensation_risk.level, "low")
        self.assertTrue(res.assessment.condensation_risk.surface_measurement_available)
        self.assertGreater(res.assessment.condensation_risk.condensation_margin_c or 0, 3.5)

    def test_cold_window_below_dew_point_is_critical(self) -> None:
        # 17.2°C, 74% RH -> dew point ~12.5°C; window surface 11.8°C -> -0.7°C margin
        history = _make_history(
            [70.0, 71.0, 72.0, 73.0, 74.0, 74.0],
            temp_c=17.2,
            surface_temp_c=11.8,
        )
        res = evaluate_indoor_risk("home_001", "bed_1", "bedroom", history)
        self.assertEqual(res.assessment.condensation_risk.level, "critical")
        self.assertLess(res.assessment.condensation_risk.condensation_margin_c or 0, 0.0)
        self.assertEqual(res.assessment.confidence, "high")

    def test_missing_surface_temperature_explicitly_lowers_confidence_and_reports_limitation(
        self,
    ) -> None:
        history = _make_history(
            [58.0, 59.0, 62.0, 66.0, 68.0, 69.0],
            temp_c=20.0,
            surface_temp_c=None,
        )
        res = evaluate_indoor_risk("home_001", "kitchen_1", "kitchen", history)
        self.assertFalse(res.assessment.condensation_risk.surface_measurement_available)
        self.assertIsNone(res.assessment.condensation_risk.condensation_margin_c)
        self.assertEqual(res.assessment.confidence, "low")
        self.assertEqual(res.assessment.data_quality, "partial")
        self.assertTrue(
            any("surface temperature is missing" in lim.lower() for lim in res.assessment.limitations)
        )
        self.assertTrue(
            any("extractor" in rec.title.lower() for rec in res.assessment.recommendations)
        )

    def test_single_short_humidity_spike_does_not_trigger_high_mould_claim(self) -> None:
        # 11 normal readings + 1 short cooking/shower spike
        history = _make_history(
            [52.0, 54.0, 55.0, 55.0, 56.0, 54.0, 53.0, 54.0, 55.0, 56.0, 57.0, 79.0],
            temp_c=20.5,
            surface_temp_c=19.5,
        )
        res = evaluate_indoor_risk("home_001", "kitchen_1", "kitchen", history)
        self.assertEqual(
            res.assessment.mould_conducive_conditions.duration_factor,
            "short_humidity_spike",
        )
        self.assertNotIn(
            res.assessment.mould_conducive_conditions.level, ("high", "critical")
        )

    def test_repeated_elevated_humidity_flags_conducive_conditions_without_claiming_mould(
        self,
    ) -> None:
        history = _make_history(
            [71.0, 72.0, 73.0, 74.0, 75.0, 76.0, 75.0, 74.0, 74.0],
            temp_c=17.2,
            surface_temp_c=11.8,
        )
        res = evaluate_indoor_risk("home_001", "bed_1", "bedroom", history)
        self.assertIn(
            res.assessment.mould_conducive_conditions.level, ("high", "critical")
        )
        self.assertEqual(
            res.assessment.mould_conducive_conditions.duration_factor,
            "repeated_elevated_humidity",
        )
        self.assertIn(
            "not confirmed biological mould",
            res.assessment.mould_conducive_conditions.explanation.lower(),
        )

    def test_single_reading_returns_insufficient_history(self) -> None:
        history = _make_history([78.0], temp_c=19.0, surface_temp_c=17.0)
        res = evaluate_indoor_risk("home_001", "bath_1", "bathroom", history)
        self.assertEqual(
            res.assessment.mould_conducive_conditions.duration_factor,
            "insufficient_history",
        )
        self.assertEqual(res.assessment.confidence, "medium")


if __name__ == "__main__":
    unittest.main()
