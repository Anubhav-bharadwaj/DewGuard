"""Indoor surface condensation risk assessment.

Compares measured wall/window surface temperature against indoor dew point
when available, and explicitly reports limitations when surface temperature is missing.
"""

from __future__ import annotations

from backend.shared.schemas import (
    CondensationAssessment,
    IndoorEnvironmentalReading,
)
from backend.shared.scoring import clamp_score, score_to_interface_level


def compute_condensation_margin_c(
    reading: IndoorEnvironmentalReading,
    indoor_dew_point_c: float,
) -> float | None:
    """Compare surface temperature with indoor dew point when surface temp is available."""
    if reading.surface_temperature_c is None:
        return None
    return round(reading.surface_temperature_c - indoor_dew_point_c, 2)


def assess_condensation(
    reading: IndoorEnvironmentalReading,
    indoor_dew_point_c: float,
) -> CondensationAssessment:
    """Evaluate indoor condensation risk with explicit surface-probe transparency."""
    margin_c = compute_condensation_margin_c(reading, indoor_dew_point_c)

    if margin_c is not None and reading.surface_temperature_c is not None:
        if margin_c <= 0.0:
            score = clamp_score(80 + min(18.0, abs(margin_c) * 9.0))
            explanation = (
                f"Measured surface ({reading.surface_temperature_c:.1f}°C) is at or "
                f"{abs(margin_c):.1f}°C below the indoor dew point ({indoor_dew_point_c:.1f}°C), "
                "creating active condensation conditions."
            )
        elif margin_c <= 1.5:
            score = clamp_score(74 - (margin_c / 1.5) * 16.0)
            explanation = (
                f"Measured surface ({reading.surface_temperature_c:.1f}°C) is only "
                f"{margin_c:.1f}°C above the indoor dew point ({indoor_dew_point_c:.1f}°C), "
                "leaving minimal buffer against sensor uncertainty or overnight cooling."
            )
        elif margin_c <= 3.5:
            score = clamp_score(48 - ((margin_c - 1.5) / 2.0) * 18.0)
            explanation = (
                f"Measured surface ({reading.surface_temperature_c:.1f}°C) sits "
                f"{margin_c:.1f}°C above the dew point ({indoor_dew_point_c:.1f}°C); "
                "condensation is unlikely unless the surface cools further."
            )
        else:
            score = clamp_score(22 - min(16.0, (margin_c - 3.5) * 3.0))
            explanation = (
                f"Measured surface ({reading.surface_temperature_c:.1f}°C) remains "
                f"{margin_c:.1f}°C warmer than the dew point ({indoor_dew_point_c:.1f}°C), "
                "maintaining a healthy margin against condensation."
            )

        return CondensationAssessment(
            score=score,
            level=score_to_interface_level(score),
            surface_measurement_available=True,
            condensation_margin_c=margin_c,
            explanation=explanation,
        )

    # Surface temperature missing: estimate conservatively from room RH & air temperature
    estimated_score = 15.0
    if reading.relative_humidity >= 75.0:
        estimated_score += 42.0
    elif reading.relative_humidity >= 68.0:
        estimated_score += 30.0
    elif reading.relative_humidity >= 60.0:
        estimated_score += 18.0

    if reading.temperature_c <= 17.5:
        estimated_score += 12.0
    elif reading.temperature_c <= 19.5:
        estimated_score += 6.0

    bounded = clamp_score(min(72.0, estimated_score))
    return CondensationAssessment(
        score=bounded,
        level=score_to_interface_level(bounded),
        surface_measurement_available=False,
        condensation_margin_c=None,
        explanation=(
            f"Surface temperature is not measured. Estimated from {reading.relative_humidity:.0f}% RH "
            f"and {indoor_dew_point_c:.1f}°C dew point; cold exterior windows or uninsulated corners "
            "cannot be confirmed directly."
        ),
    )
