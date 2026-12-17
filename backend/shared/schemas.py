"""Pydantic v2 data contracts aligned 1:1 with `src/types/contracts.ts`."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from backend.shared.validation import (
    DEW_POINT_MAX_C,
    DEW_POINT_MIN_C,
    HUMIDITY_MAX_PCT,
    HUMIDITY_MIN_PCT,
    INDOOR_TEMP_MAX_C,
    INDOOR_TEMP_MIN_C,
    LAT_MAX,
    LAT_MIN,
    LON_MAX,
    LON_MIN,
    OUTDOOR_TEMP_MAX_C,
    OUTDOOR_TEMP_MIN_C,
    WIND_MAX_KMH,
    ensure_timezone_aware,
)

DataSourceType = Literal[
    "open_meteo_forecast",
    "manual_entry",
    "sensor_reading",
    "calculated",
    "demo",
]
DataQualityLevel = Literal["good", "partial", "stale", "missing"]
RiskLevel = Literal["low", "moderate", "high", "critical"]
ConfidenceLevel = Literal["low", "medium", "high", "illustrative"]
TemperatureUnit = Literal["C", "F"]
RoomType = Literal[
    "bedroom",
    "living_room",
    "kitchen",
    "bathroom",
    "basement",
    "storage",
    "other",
]
GrowthStage = Literal[
    "germination",
    "seedling",
    "vegetative",
    "bud_break",
    "flowering",
    "fruiting",
    "maturation",
    "harvest_ready",
]
AlertCategory = Literal[
    "crop_dew",
    "crop_frost",
    "indoor_condensation",
    "mould_conditions",
]
ModuleType = Literal["crop", "indoor"]


class DewGuardModel(BaseModel):
    """Base contract model enforcing stripped strings and strict extra-field handling."""

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid",
        populate_by_name=True,
    )


class GeoLocation(DewGuardModel):
    """Geographic location in decimal degrees."""

    latitude: float = Field(ge=LAT_MIN, le=LAT_MAX)
    longitude: float = Field(ge=LON_MIN, le=LON_MAX)
    elevation_m: float | None = Field(default=None, ge=-500.0, le=9000.0)
    region_label: str | None = Field(default=None, max_length=120)


class MeasurementValue(DewGuardModel):
    """Single environmental reading carrying unit, timestamp, source, and quality."""

    value: float | None = None
    unit: str = Field(min_length=1, max_length=16)
    timestamp: datetime
    source: DataSourceType
    quality: DataQualityLevel

    @field_validator("timestamp")
    @classmethod
    def _normalize_timestamp(cls, val: datetime) -> datetime:
        return ensure_timezone_aware(val)


class OutdoorEnvironmentalReading(DewGuardModel):
    """Hourly or spot outdoor meteorological measurement for Crop Guard."""

    timestamp: datetime
    temperature_2m_c: float = Field(ge=OUTDOOR_TEMP_MIN_C, le=OUTDOOR_TEMP_MAX_C)
    relative_humidity_2m: float = Field(ge=HUMIDITY_MIN_PCT, le=HUMIDITY_MAX_PCT)
    dew_point_2m_c: float | None = Field(
        default=None, ge=DEW_POINT_MIN_C, le=DEW_POINT_MAX_C
    )
    wind_speed_10m_kmh: float | None = Field(default=None, ge=0.0, le=WIND_MAX_KMH)
    cloud_cover_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    precipitation_mm: float | None = Field(default=None, ge=0.0, le=500.0)
    soil_temperature_0cm_c: float | None = Field(default=None, ge=-40.0, le=70.0)
    crop_surface_temperature_c: float | None = Field(default=None, ge=-60.0, le=70.0)
    source: DataSourceType
    data_quality: DataQualityLevel

    @field_validator("timestamp")
    @classmethod
    def _normalize_timestamp(cls, val: datetime) -> datetime:
        return ensure_timezone_aware(val)

    @model_validator(mode="after")
    def _check_dew_point_physical_order(self) -> "OutdoorEnvironmentalReading":
        if (
            self.dew_point_2m_c is not None
            and self.dew_point_2m_c > self.temperature_2m_c + 0.5
        ):
            raise ValueError(
                "dew_point_2m_c cannot exceed temperature_2m_c beyond 0.5°C sensor tolerance."
            )
        return self


class IndoorEnvironmentalReading(DewGuardModel):
    """Room-level indoor environmental measurement for Indoor Guard."""

    timestamp: datetime
    temperature_c: float = Field(ge=INDOOR_TEMP_MIN_C, le=INDOOR_TEMP_MAX_C)
    relative_humidity: float = Field(ge=HUMIDITY_MIN_PCT, le=HUMIDITY_MAX_PCT)
    dew_point_c: float | None = Field(
        default=None, ge=DEW_POINT_MIN_C, le=DEW_POINT_MAX_C
    )
    surface_temperature_c: float | None = Field(default=None, ge=-30.0, le=60.0)
    elevated_humidity_hours: float | None = Field(default=None, ge=0.0, le=720.0)
    source: DataSourceType
    data_quality: DataQualityLevel

    @field_validator("timestamp")
    @classmethod
    def _normalize_timestamp(cls, val: datetime) -> datetime:
        return ensure_timezone_aware(val)

    @model_validator(mode="after")
    def _check_dew_point_physical_order(self) -> "IndoorEnvironmentalReading":
        if self.dew_point_c is not None and self.dew_point_c > self.temperature_c + 0.5:
            raise ValueError(
                "dew_point_c cannot exceed indoor temperature_c beyond 0.5°C tolerance."
            )
        return self


class FarmProfile(DewGuardModel):
    """Farm profile contract matching Blueprint Section 9.4."""

    profile_id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=120)
    location: GeoLocation
    crop: str = Field(min_length=1, max_length=64)
    growth_stage: GrowthStage
    farm_size_acres: float = Field(gt=0.0, le=100000.0)
    created_at: datetime | None = None

    @field_validator("created_at")
    @classmethod
    def _normalize_created_at(cls, val: datetime | None) -> datetime | None:
        return ensure_timezone_aware(val) if val is not None else None


class IndoorRoomConfig(DewGuardModel):
    """Monitored indoor room entry within a property profile."""

    room_id: str = Field(min_length=1, max_length=64)
    room_name: str = Field(min_length=1, max_length=120)
    room_type: RoomType
    temperature_c: float = Field(ge=INDOOR_TEMP_MIN_C, le=INDOOR_TEMP_MAX_C)
    relative_humidity: float = Field(ge=HUMIDITY_MIN_PCT, le=HUMIDITY_MAX_PCT)
    surface_temperature_c: float | None = Field(default=None, ge=-30.0, le=60.0)


class IndoorPropertyProfile(DewGuardModel):
    """Indoor property profile contract matching Blueprint Section 9.5."""

    profile_id: str = Field(min_length=1, max_length=64)
    property_name: str = Field(min_length=1, max_length=120)
    rooms: list[IndoorRoomConfig] = Field(min_length=1)
    created_at: datetime | None = None

    @field_validator("created_at")
    @classmethod
    def _normalize_created_at(cls, val: datetime | None) -> datetime | None:
        return ensure_timezone_aware(val) if val is not None else None


class RecommendationItem(DewGuardModel):
    """Actionable guidance paired with a risk assessment."""

    id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=120)
    action: str = Field(min_length=1, max_length=400)
    priority: RiskLevel
    module: ModuleType
    rationale: str | None = Field(default=None, max_length=400)


class DewLikelihoodAssessment(DewGuardModel):
    """Outdoor dew-formation likelihood summary."""

    score: int = Field(ge=0, le=100)
    level: RiskLevel
    explanation: str = Field(min_length=1, max_length=500)
    dew_point_difference_c: float | None = None


class FrostConditionAssessment(DewGuardModel):
    """Outdoor frost-condition summary keeping 2m air vs. leaf temperature explicit."""

    score: int = Field(ge=0, le=100)
    level: RiskLevel
    explanation: str = Field(min_length=1, max_length=500)
    air_temp_not_leaf_temp_notice: str = (
        "Air temperature at 2m does not directly confirm crop-leaf frost."
    )


class CropVulnerabilityAssessment(DewGuardModel):
    """Crop-specific sensitivity assessment."""

    level: RiskLevel
    crop: str = Field(min_length=1, max_length=64)
    growth_stage: GrowthStage
    notes: str = Field(min_length=1, max_length=500)


class CropRiskAssessmentResponse(DewGuardModel):
    """Unified response contract for Crop Guard assessments."""

    profile_id: str = Field(min_length=1, max_length=64)
    timestamp: datetime
    source: DataSourceType
    data_quality: DataQualityLevel
    confidence: ConfidenceLevel
    dew_likelihood: DewLikelihoodAssessment
    frost_condition: FrostConditionAssessment
    crop_vulnerability: CropVulnerabilityAssessment
    recommendations: list[RecommendationItem] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)

    @field_validator("timestamp")
    @classmethod
    def _normalize_timestamp(cls, val: datetime) -> datetime:
        return ensure_timezone_aware(val)


class CondensationAssessment(DewGuardModel):
    """Indoor surface condensation assessment."""

    score: int = Field(ge=0, le=100)
    level: RiskLevel
    surface_measurement_available: bool
    condensation_margin_c: float | None = None
    explanation: str = Field(min_length=1, max_length=500)


class MouldConduciveAssessment(DewGuardModel):
    """Mould-conducive duration assessment (distinct from biological mould detection)."""

    score: int = Field(ge=0, le=100)
    level: RiskLevel
    duration_factor: str = Field(min_length=1, max_length=120)
    explanation: str = Field(min_length=1, max_length=500)


class IndoorRiskAssessmentResponse(DewGuardModel):
    """Unified response contract for Indoor Guard assessments."""

    profile_id: str = Field(min_length=1, max_length=64)
    room_id: str = Field(min_length=1, max_length=64)
    timestamp: datetime
    source: DataSourceType
    data_quality: DataQualityLevel
    confidence: ConfidenceLevel
    condensation_risk: CondensationAssessment
    mould_conducive_conditions: MouldConduciveAssessment
    recommendations: list[RecommendationItem] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)

    @field_validator("timestamp")
    @classmethod
    def _normalize_timestamp(cls, val: datetime) -> datetime:
        return ensure_timezone_aware(val)


class RiskHistoryRecord(DewGuardModel):
    """Historical risk record contract matching Blueprint Section 9.6."""

    profile_id: str = Field(min_length=1, max_length=64)
    timestamp: datetime
    risk_type: str = Field(min_length=1, max_length=64)
    score: int = Field(ge=0, le=100)
    level: RiskLevel
    confidence: ConfidenceLevel
    source: DataSourceType
    module: ModuleType

    @field_validator("timestamp")
    @classmethod
    def _normalize_timestamp(cls, val: datetime) -> datetime:
        return ensure_timezone_aware(val)


class AlertRecord(DewGuardModel):
    """Environmental alert contract across Crop Guard and Indoor Guard."""

    alert_id: str = Field(min_length=1, max_length=64)
    profile_id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=160)
    category: AlertCategory
    module: ModuleType
    severity: RiskLevel
    location_name: str = Field(min_length=1, max_length=120)
    timestamp: datetime
    description: str = Field(min_length=1, max_length=600)
    recommended_action: str = Field(min_length=1, max_length=400)
    source: DataSourceType
    acknowledged: bool = False

    @field_validator("timestamp")
    @classmethod
    def _normalize_timestamp(cls, val: datetime) -> datetime:
        return ensure_timezone_aware(val)


class WeatherForecastBundle(DewGuardModel):
    """Validated hourly forecast response bundle from Open-Meteo."""

    location: GeoLocation
    timezone: str = Field(min_length=1, max_length=64)
    utc_offset_seconds: int = 0
    fetched_at: datetime
    source: DataSourceType = "open_meteo_forecast"
    data_quality: DataQualityLevel
    missing_variables: list[str] = Field(default_factory=list)
    cached: bool = False
    hourly_readings: list[OutdoorEnvironmentalReading] = Field(min_length=1)

    @field_validator("fetched_at")
    @classmethod
    def _normalize_fetched_at(cls, val: datetime) -> datetime:
        return ensure_timezone_aware(val)


SubscriptionStatus = Literal["unsubscribed", "pending_confirmation", "confirmed"]


def _default_notify_severities() -> list[RiskLevel]:
    return ["high", "critical"]


class AlertSubscriptionRecord(DewGuardModel):
    """User-controlled email alert subscription and threshold preferences."""

    email: str | None = Field(default=None, max_length=160)
    status: SubscriptionStatus = "unsubscribed"
    subscription_arn: str | None = Field(default=None, max_length=256)
    notify_severities: list[RiskLevel] = Field(
        default_factory=_default_notify_severities
    )
    indoor_rh_threshold_pct: float = Field(default=70.0, ge=40.0, le=95.0)
    updated_at: datetime

    @field_validator("updated_at")
    @classmethod
    def _normalize_updated_at(cls, val: datetime) -> datetime:
        return ensure_timezone_aware(val)
