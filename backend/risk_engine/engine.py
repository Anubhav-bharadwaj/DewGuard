"""Unified orchestrator for the Crop Dew & Frost Risk Engine."""

from __future__ import annotations

from pydantic import BaseModel

from backend.risk_engine.crop_vulnerability import assess_crop_vulnerability
from backend.risk_engine.dew import assess_dew_likelihood
from backend.risk_engine.frost import assess_frost_condition
from backend.shared.recommendations import build_recommendation
from backend.shared.schemas import (
    ConfidenceLevel,
    CropRiskAssessmentResponse,
    CropVulnerabilityAssessment,
    DataQualityLevel,
    DewLikelihoodAssessment,
    FarmProfile,
    FrostConditionAssessment,
    OutdoorEnvironmentalReading,
    RecommendationItem,
)


class HourlyCropRiskPoint(BaseModel):
    """Per-hour illustrative dew and frost index produced by the Crop Risk Engine."""

    timestamp: str
    dew_score: int
    frost_score: int


class CropRiskBundleResult(BaseModel):
    """Assessment response paired with optional 24h hourly risk timeline."""

    assessment: CropRiskAssessmentResponse
    hourly_timeline: list[HourlyCropRiskPoint]


def _determine_confidence_and_quality(
    reading: OutdoorEnvironmentalReading,
) -> tuple[ConfidenceLevel, DataQualityLevel, list[str]]:
    missing_fields: list[str] = []
    if reading.dew_point_2m_c is None:
        missing_fields.append("dew_point_2m_c")
    if reading.wind_speed_10m_kmh is None:
        missing_fields.append("wind_speed_10m_kmh")
    if reading.cloud_cover_pct is None:
        missing_fields.append("cloud_cover_pct")
    if reading.soil_temperature_0cm_c is None:
        missing_fields.append("soil_temperature_0cm_c")

    limitations: list[str] = [
        "Scores (0–100) are transparent rule-based indicators, not calibrated statistical probabilities."
    ]

    if reading.crop_surface_temperature_c is None:
        limitations.append(
            "Crop-surface temperature is not measured; 2m shelter air temperature can differ from exposed leaf or bud temperature."
        )

    if missing_fields:
        limitations.append(
            f"Missing optional weather variables ({', '.join(missing_fields)}) reduced assessment completeness."
        )

    quality: DataQualityLevel = reading.data_quality
    if missing_fields and quality == "good":
        quality = "partial"

    core_missing = sum(
        1
        for field in (
            reading.dew_point_2m_c,
            reading.wind_speed_10m_kmh,
            reading.cloud_cover_pct,
        )
        if field is None
    )

    if core_missing >= 2 or quality in ("stale", "missing"):
        confidence: ConfidenceLevel = "low"
    elif reading.crop_surface_temperature_c is not None and core_missing == 0:
        confidence = "high"
    else:
        confidence = "medium"

    return confidence, quality, limitations


def _build_crop_recommendations(
    profile: FarmProfile,
    reading: OutdoorEnvironmentalReading,
    dew: DewLikelihoodAssessment,
    frost: FrostConditionAssessment,
    vulnerability: CropVulnerabilityAssessment,
) -> list[RecommendationItem]:
    crop_key = profile.crop.strip().lower()
    stage_label = profile.growth_stage.replace("_", " ")
    recs: list[RecommendationItem] = []

    if frost.level in ("high", "critical"):
        if crop_key in ("apple", "grape"):
            recs.append(
                build_recommendation(
                    rec_id="crop-frost-orchard",
                    title="Inspect low-lying orchard rows & frost readiness",
                    action=(
                        f"Check lower slopes in {profile.name} before sunrise and verify on-site "
                        f"{crop_key} {stage_label} tissue temperature before activating frost fans or micro-sprinklers."
                    ),
                    priority=frost.level,
                    module="crop",
                    rationale=frost.explanation,
                )
            )
        elif crop_key in ("potato", "tomato"):
            recs.append(
                build_recommendation(
                    rec_id="crop-frost-row-cover",
                    title="Prepare tender foliage cold protection",
                    action=(
                        f"Verify row-cover sealing or soil moisture heat retention on {crop_key} plots "
                        f"({stage_label}), prioritizing windward edges and low pockets."
                    ),
                    priority=frost.level,
                    module="crop",
                    rationale=frost.explanation,
                )
            )
        else:
            recs.append(
                build_recommendation(
                    rec_id="crop-frost-field-check",
                    title="Verify canopy temperature in cold-air pockets",
                    action=(
                        f"Inspect low-lying zones of {profile.name} ({profile.crop}, {stage_label}) "
                        "around dawn and confirm on-site leaf temperature rather than relying on 2m forecasts alone."
                    ),
                    priority=frost.level,
                    module="crop",
                    rationale=frost.explanation,
                )
            )
    elif frost.level == "moderate":
        recs.append(
            build_recommendation(
                rec_id="crop-frost-watch",
                title="Monitor overnight cooling trend",
                action=(
                    f"Track pre-dawn temperature dips for {profile.crop} ({stage_label}); "
                    "avoid disturbing bare soil prior to cool nights so stored daytime warmth is preserved."
                ),
                priority="moderate",
                module="crop",
                rationale=frost.explanation,
            )
        )

    if dew.level in ("high", "critical"):
        if crop_key in ("wheat", "mustard"):
            recs.append(
                build_recommendation(
                    rec_id="crop-dew-spray-timing",
                    title="Delay morning foliar applications",
                    action=(
                        f"Hold foliar sprays or top-dressing on {profile.crop} ({stage_label}) until "
                        "morning sunlight and airflow evaporate surface leaf moisture."
                    ),
                    priority=dew.level,
                    module="crop",
                    rationale=dew.explanation,
                )
            )
        elif crop_key in ("potato", "tomato", "grape"):
            recs.append(
                build_recommendation(
                    rec_id="crop-dew-canopy-scouting",
                    title="Scout dense lower canopy after sunrise",
                    action=(
                        f"Inspect shaded lower foliage of {profile.crop} ({stage_label}) for prolonged "
                        "wetness duration and avoid overhead irrigation late in the afternoon."
                    ),
                    priority=dew.level,
                    module="crop",
                    rationale=dew.explanation,
                )
            )
        else:
            recs.append(
                build_recommendation(
                    rec_id="crop-dew-drying",
                    title="Allow morning canopy drying before field entry",
                    action=(
                        f"Delay mechanical field passes in {profile.crop} until surface dew clears "
                        "to reduce foliar moisture spread."
                    ),
                    priority=dew.level,
                    module="crop",
                    rationale=dew.explanation,
                )
            )

    if not recs:
        recs.append(
            build_recommendation(
                rec_id="crop-routine-monitoring",
                title="Continue routine crop weather monitoring",
                action=(
                    f"Current indicators show {vulnerability.level} vulnerability for {profile.crop} "
                    f"({stage_label}). Maintain normal field operations and check evening forecast updates."
                ),
                priority="low",
                module="crop",
                rationale="Neither dew-point saturation nor freezing conditions are strongly indicated.",
            )
        )

    return recs


def evaluate_crop_risk(
    profile: FarmProfile,
    reading: OutdoorEnvironmentalReading,
) -> CropRiskAssessmentResponse:
    """Run the full Crop Guard evaluation for a farm profile and single reading."""
    dew = assess_dew_likelihood(reading)
    frost = assess_frost_condition(reading)
    vulnerability = assess_crop_vulnerability(profile, dew, frost)
    confidence, data_quality, limitations = _determine_confidence_and_quality(reading)
    recommendations = _build_crop_recommendations(
        profile, reading, dew, frost, vulnerability
    )

    return CropRiskAssessmentResponse(
        profile_id=profile.profile_id,
        timestamp=reading.timestamp,
        source=reading.source,
        data_quality=data_quality,
        confidence=confidence,
        dew_likelihood=dew,
        frost_condition=frost,
        crop_vulnerability=vulnerability,
        recommendations=recommendations,
        limitations=limitations,
    )


def evaluate_crop_risk_series(
    profile: FarmProfile,
    readings: list[OutdoorEnvironmentalReading],
    *,
    spot_index: int = 0,
) -> CropRiskBundleResult:
    """Evaluate a spot reading plus an hourly dew/frost index timeline."""
    if not readings:
        raise ValueError("At least one OutdoorEnvironmentalReading is required.")

    bounded_idx = max(0, min(len(readings) - 1, spot_index))
    assessment = evaluate_crop_risk(profile, readings[bounded_idx])

    timeline: list[HourlyCropRiskPoint] = []
    for item in readings:
        dew_res = assess_dew_likelihood(item)
        frost_res = assess_frost_condition(item)
        timeline.append(
            HourlyCropRiskPoint(
                timestamp=item.timestamp.isoformat(),
                dew_score=dew_res.score,
                frost_score=frost_res.score,
            )
        )

    return CropRiskBundleResult(
        assessment=assessment,
        hourly_timeline=timeline,
    )
