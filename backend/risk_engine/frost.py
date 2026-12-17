"""Rule-based frost-condition assessment for Crop Guard.

Maintains strict scientific honesty: air temperature at 2 metres is not
crop-leaf surface temperature and cannot independently confirm crop frost.
"""

from __future__ import annotations

from backend.shared.schemas import (
    FrostConditionAssessment,
    OutdoorEnvironmentalReading,
)
from backend.shared.scoring import clamp_score, score_to_interface_level

AIR_TEMP_NOTICE = (
    "Air temperature at 2m does not directly confirm crop-leaf frost; "
    "exposed foliage can cool below shelter air on clear, calm nights."
)


def assess_frost_condition(
    reading: OutdoorEnvironmentalReading,
) -> FrostConditionAssessment:
    """Evaluate frost-conducive atmospheric conditions using available variables."""
    score = 0.0
    factors: list[str] = []

    # Use crop surface temperature as primary if measured; otherwise 2m air temp
    reference_temp = (
        reading.crop_surface_temperature_c
        if reading.crop_surface_temperature_c is not None
        else reading.temperature_2m_c
    )
    temp_label = (
        "measured crop-surface temperature"
        if reading.crop_surface_temperature_c is not None
        else "2m air temperature"
    )

    # 1. Core temperature proximity to freezing (up to 65 points)
    if reference_temp <= -1.0:
        score += 65
        factors.append(f"sub-freezing {temp_label} ({reference_temp:.1f}°C)")
    elif reference_temp <= 0.5:
        score += 54
        factors.append(f"freezing-threshold {temp_label} ({reference_temp:.1f}°C)")
    elif reference_temp <= 2.5:
        score += 40
        factors.append(f"near-freezing {temp_label} ({reference_temp:.1f}°C)")
    elif reference_temp <= 5.0:
        score += 22
        factors.append(f"cool {temp_label} ({reference_temp:.1f}°C)")
    elif reference_temp <= 8.0:
        score += 10
        factors.append(f"mildly cool {temp_label} ({reference_temp:.1f}°C)")
    else:
        score += 2
        factors.append(
            f"{temp_label} ({reference_temp:.1f}°C) stays comfortably above freezing"
        )

    # 2. Radiative cooling amplifier when temp is below 8°C (up to 25 points)
    cool_enough_for_radiation = reference_temp <= 8.0
    if cool_enough_for_radiation:
        if reading.cloud_cover_pct is not None:
            if reading.cloud_cover_pct <= 20.0:
                score += 14
                factors.append(
                    f"clear sky ({reading.cloud_cover_pct:.0f}% cloud) increases radiative heat loss"
                )
            elif reading.cloud_cover_pct <= 50.0:
                score += 6
            else:
                score -= 5
                factors.append(
                    f"cloud blanket ({reading.cloud_cover_pct:.0f}%) moderates overnight cooling"
                )

        if reading.wind_speed_10m_kmh is not None:
            if reading.wind_speed_10m_kmh <= 5.0:
                score += 12
                factors.append(
                    f"calm wind ({reading.wind_speed_10m_kmh:.1f} km/h) allows cold air pooling"
                )
            elif reading.wind_speed_10m_kmh <= 10.0:
                score += 5
            else:
                score -= 6
                factors.append(
                    f"breeze ({reading.wind_speed_10m_kmh:.1f} km/h) mixes warmer air down"
                )

    # 3. Sub-zero dew point / dry-air cooling context (up to 8 points)
    if reading.dew_point_2m_c is not None and reference_temp <= 6.0:
        if reading.dew_point_2m_c <= 0.0:
            score += 8
            factors.append(
                f"sub-zero dew point ({reading.dew_point_2m_c:.1f}°C) supports deeper night cooling"
            )
        elif reading.dew_point_2m_c <= 2.5:
            score += 3

    # 4. Soil warmth buffering when measured at 0cm
    if reading.soil_temperature_0cm_c is not None and reference_temp <= 5.0:
        if reading.soil_temperature_0cm_c <= 1.5:
            score += 5
            factors.append(
                f"cold surface soil ({reading.soil_temperature_0cm_c:.1f}°C) offers little heat buffering"
            )
        elif reading.soil_temperature_0cm_c >= 8.0:
            score -= 4
            factors.append(
                f"warmer soil ({reading.soil_temperature_0cm_c:.1f}°C) buffers near-ground cooling"
            )

    bounded_score = clamp_score(score)
    level = score_to_interface_level(bounded_score)

    explanation = "; ".join(factors[:3]).capitalize() + "."
    if reading.crop_surface_temperature_c is None:
        explanation += (
            " Crop-surface temperature is unavailable, so leaf-level frost cannot be confirmed from air forecasts alone."
        )

    return FrostConditionAssessment(
        score=bounded_score,
        level=level,
        explanation=explanation,
        air_temp_not_leaf_temp_notice=AIR_TEMP_NOTICE,
    )
