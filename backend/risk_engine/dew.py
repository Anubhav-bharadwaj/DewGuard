"""Rule-based dew-formation likelihood assessment for Crop Guard.

Note: Scores (0-100) are transparent rule-based indicators for decision support,
not calibrated statistical probabilities.
"""

from __future__ import annotations

from backend.shared.schemas import (
    DewLikelihoodAssessment,
    OutdoorEnvironmentalReading,
)
from backend.shared.scoring import clamp_score, score_to_interface_level


def compute_dew_point_difference_c(
    reading: OutdoorEnvironmentalReading,
) -> float | None:
    """Return air temperature minus dew point in °C when dew point is available."""
    if reading.dew_point_2m_c is None:
        return None
    return round(reading.temperature_2m_c - reading.dew_point_2m_c, 2)


def assess_dew_likelihood(
    reading: OutdoorEnvironmentalReading,
) -> DewLikelihoodAssessment:
    """Evaluate overnight/early-morning dew likelihood from available meteorology.

    Considers dew-point spread (air minus dew point), relative humidity,
    wind speed, cloud cover, optional crop-surface temperature, and precipitation.
    """
    spread_c = compute_dew_point_difference_c(reading)
    factors: list[str] = []
    score = 0.0

    # 1. Moisture & saturation proximity (up to 55 points)
    if spread_c is not None:
        if spread_c <= 1.0:
            score += 48
            factors.append(
                f"air temperature is within {spread_c:.1f}°C of dew point (near saturation)"
            )
        elif spread_c <= 2.2:
            score += 36
            factors.append(
                f"narrow {spread_c:.1f}°C dew-point spread brings air close to saturation"
            )
        elif spread_c <= 4.0:
            score += 22
            factors.append(
                f"moderate {spread_c:.1f}°C dew-point spread"
            )
        elif spread_c <= 6.5:
            score += 10
            factors.append(f"{spread_c:.1f}°C dew-point spread leaves moderate drying margin")
        else:
            score += 3
            factors.append(f"wide {spread_c:.1f}°C dew-point spread limits saturation")
    else:
        # Fallback when dew_point_2m_c is unavailable: rely conservatively on RH
        if reading.relative_humidity_2m >= 90.0:
            score += 40
            factors.append(
                f"high relative humidity ({reading.relative_humidity_2m:.0f}%) with dew point unavailable"
            )
        elif reading.relative_humidity_2m >= 80.0:
            score += 26
            factors.append(
                f"elevated relative humidity ({reading.relative_humidity_2m:.0f}%)"
            )
        elif reading.relative_humidity_2m >= 65.0:
            score += 12
        else:
            score += 4

    # Humidity bonus/confirmation (up to 12 points)
    if reading.relative_humidity_2m >= 90.0:
        score += 12
    elif reading.relative_humidity_2m >= 82.0:
        score += 8
    elif reading.relative_humidity_2m >= 72.0:
        score += 4

    # 2. Calm wind allows boundary-layer moisture pooling (up to 18 points)
    if reading.wind_speed_10m_kmh is not None:
        if reading.wind_speed_10m_kmh <= 5.0:
            score += 18
            factors.append(
                f"calm wind ({reading.wind_speed_10m_kmh:.1f} km/h) limits canopy mixing"
            )
        elif reading.wind_speed_10m_kmh <= 10.0:
            score += 10
            factors.append(
                f"light breeze ({reading.wind_speed_10m_kmh:.1f} km/h)"
            )
        elif reading.wind_speed_10m_kmh <= 18.0:
            score += 3
        else:
            score -= 6
            factors.append(
                f"stronger wind ({reading.wind_speed_10m_kmh:.1f} km/h) disrupts dew settling"
            )

    # 3. Clear sky promotes radiative leaf cooling (up to 15 points)
    if reading.cloud_cover_pct is not None:
        if reading.cloud_cover_pct <= 20.0:
            score += 15
            factors.append(
                f"clear sky ({reading.cloud_cover_pct:.0f}% cloud) accelerates radiative surface cooling"
            )
        elif reading.cloud_cover_pct <= 50.0:
            score += 8
        else:
            score += 2
            factors.append(
                f"cloud cover ({reading.cloud_cover_pct:.0f}%) slows radiative surface cooling"
            )

    # 4. Crop-surface temperature adjustment when directly measured
    if (
        reading.crop_surface_temperature_c is not None
        and reading.dew_point_2m_c is not None
    ):
        surface_margin = reading.crop_surface_temperature_c - reading.dew_point_2m_c
        if surface_margin <= 0.0:
            score += 14
            factors.append(
                f"measured crop surface ({reading.crop_surface_temperature_c:.1f}°C) is at or below dew point"
            )
        elif surface_margin <= 1.0:
            score += 6
        else:
            score -= 6

    # 5. Active precipitation wets foliage directly rather than pure dew condensation
    if reading.precipitation_mm is not None and reading.precipitation_mm >= 0.5:
        factors.append(
            f"active precipitation ({reading.precipitation_mm:.1f} mm) indicates direct rain wetness alongside high humidity"
        )

    bounded_score = clamp_score(score)
    level = score_to_interface_level(bounded_score)

    if factors:
        summary = "; ".join(factors[:3]).capitalize() + "."
    else:
        summary = "Limited meteorological inputs available to evaluate dew formation."

    if reading.crop_surface_temperature_c is None:
        summary += (
            " Surface cooling on leaves is not directly measured and still governs actual dew."
        )

    return DewLikelihoodAssessment(
        score=bounded_score,
        level=level,
        explanation=summary,
        dew_point_difference_c=spread_c,
    )
