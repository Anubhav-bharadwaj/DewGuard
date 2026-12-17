"""Unified orchestrator for the Indoor Condensation & Mould-Conducive Engine."""

from __future__ import annotations

from pydantic import BaseModel

from backend.indoor_engine.condensation import assess_condensation
from backend.indoor_engine.dewpoint import resolve_indoor_dew_point_c
from backend.indoor_engine.mould_conditions import (
    ELEVATED_RH_THRESHOLD,
    assess_mould_conducive_conditions,
)
from backend.shared.recommendations import build_recommendation
from backend.shared.schemas import (
    CondensationAssessment,
    ConfidenceLevel,
    DataQualityLevel,
    IndoorEnvironmentalReading,
    IndoorRiskAssessmentResponse,
    MouldConduciveAssessment,
    RecommendationItem,
    RoomType,
)


class IndoorRiskBundleResult(BaseModel):
    """Indoor assessment paired with calculated dew point and elevated-humidity count."""

    assessment: IndoorRiskAssessmentResponse
    estimated_dew_point_c: float
    elevated_humidity_count: int


def _determine_indoor_confidence_and_limitations(
    latest: IndoorEnvironmentalReading,
    history_count: int,
    condensation: CondensationAssessment,
    mould: MouldConduciveAssessment,
) -> tuple[ConfidenceLevel, DataQualityLevel, list[str]]:
    limitations: list[str] = [
        "Scores (0–100) are rule-based environmental indicators, not calibrated clinical or structural probabilities.",
        "Elevated humidity indicators reflect mould-conducive moisture conditions only and do not detect or prove biological mould.",
    ]

    quality: DataQualityLevel = latest.data_quality
    if not condensation.surface_measurement_available:
        limitations.append(
            "Surface temperature is missing; condensation risk is estimated from room air temperature and relative humidity alone."
        )
        if quality == "good":
            quality = "partial"

    if history_count < 3 or mould.duration_factor == "insufficient_history":
        limitations.append(
            "Multi-hour humidity history is limited; sustained moisture persistence cannot be confirmed from isolated readings."
        )

    if not condensation.surface_measurement_available or quality in ("stale", "missing"):
        confidence: ConfidenceLevel = "low"
    elif history_count >= 6 and condensation.surface_measurement_available:
        confidence = "high"
    else:
        confidence = "medium"

    return confidence, quality, limitations


def _build_indoor_recommendations(
    room_type: RoomType,
    latest: IndoorEnvironmentalReading,
    condensation: CondensationAssessment,
    mould: MouldConduciveAssessment,
) -> list[RecommendationItem]:
    recs: list[RecommendationItem] = []

    if condensation.level in ("high", "critical"):
        if condensation.surface_measurement_available:
            recs.append(
                build_recommendation(
                    rec_id="indoor-surface-moisture",
                    title="Inspect cold surface & wipe standing condensation",
                    action=(
                        "Purge-ventilate the room for 10–15 minutes to lower indoor vapour pressure, "
                        "wipe visible moisture from cold window sills or frames, and keep curtains slightly open for airflow."
                    ),
                    priority=condensation.level,
                    module="indoor",
                    rationale=condensation.explanation,
                )
            )
        else:
            recs.append(
                build_recommendation(
                    rec_id="indoor-probe-check",
                    title="Check perimeter walls and window corners",
                    action=(
                        "Inspect uninsulated exterior corners and window glazing for cool spots or misting; "
                        "attaching a surface sensor improves condensation accuracy."
                    ),
                    priority=condensation.level,
                    module="indoor",
                    rationale=condensation.explanation,
                )
            )

    if room_type in ("kitchen", "bathroom") and (
        latest.relative_humidity >= 65.0 or condensation.level != "low"
    ):
        recs.append(
            build_recommendation(
                rec_id="indoor-extractor-fan",
                title="Run local extractor fan after moisture generation",
                action=(
                    f"Operate the {room_type} exhaust fan for 15–20 minutes after cooking or showering "
                    "and keep the door closed while exhausting humid air."
                ),
                priority="moderate" if condensation.level == "low" else condensation.level,
                module="indoor",
                rationale="Targeted source extraction limits vapour spreading into cooler adjacent rooms.",
            )
        )

    if mould.level in ("high", "critical"):
        recs.append(
            build_recommendation(
                rec_id="indoor-sustained-moisture",
                title="Investigate persistent moisture sources & airflow",
                action=(
                    "Increase passive cross-ventilation or dehumidification, check furniture spacing against exterior walls, "
                    "and consult building maintenance if dampness persists across multiple days."
                ),
                priority=mould.level,
                module="indoor",
                rationale=mould.explanation,
            )
        )
    elif mould.duration_factor == "short_humidity_spike":
        recs.append(
            build_recommendation(
                rec_id="indoor-spike-ventilation",
                title="Ventilate briefly after peak activity",
                action=(
                    "Brief humidity spikes are typical during daily occupancy; crack a window or vent briefly "
                    "so room RH settles back below 65%."
                ),
                priority="low",
                module="indoor",
                rationale=mould.explanation,
            )
        )

    if not recs:
        recs.append(
            build_recommendation(
                rec_id="indoor-maintain-airflow",
                title="Maintain routine ventilation and spacing",
                action=(
                    f"Current {room_type.replace('_', ' ')} humidity ({latest.relative_humidity:.0f}%) and thermal margins "
                    "are within comfortable bounds. Keep vents unobstructed."
                ),
                priority="low",
                module="indoor",
                rationale="Surface margins and humidity history do not show elevated moisture stress.",
            )
        )

    return recs


def evaluate_indoor_risk(
    profile_id: str,
    room_id: str,
    room_type: RoomType,
    history: list[IndoorEnvironmentalReading],
) -> IndoorRiskBundleResult:
    """Run the full Indoor Guard assessment for a room using its reading history."""
    if not history:
        raise ValueError("At least one IndoorEnvironmentalReading is required.")

    latest = history[-1]
    dew_point_c = resolve_indoor_dew_point_c(latest)
    condensation = assess_condensation(latest, dew_point_c)
    mould = assess_mould_conducive_conditions(history)
    confidence, quality, limitations = _determine_indoor_confidence_and_limitations(
        latest, len(history), condensation, mould
    )
    recommendations = _build_indoor_recommendations(
        room_type, latest, condensation, mould
    )
    elevated_count = sum(
        1 for item in history if item.relative_humidity >= ELEVATED_RH_THRESHOLD
    )

    assessment = IndoorRiskAssessmentResponse(
        profile_id=profile_id,
        room_id=room_id,
        timestamp=latest.timestamp,
        source=latest.source,
        data_quality=quality,
        confidence=confidence,
        condensation_risk=condensation,
        mould_conducive_conditions=mould,
        recommendations=recommendations,
        limitations=limitations,
    )

    return IndoorRiskBundleResult(
        assessment=assessment,
        estimated_dew_point_c=dew_point_c,
        elevated_humidity_count=elevated_count,
    )
