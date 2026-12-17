/**
 * Shared API data contracts aligned 1:1 with Python Pydantic schemas
 * in `backend/shared/schemas.py`.
 *
 * Naming follows snake_case JSON wire conventions so frontend requests/responses
 * and Python FastAPI/Lambda payloads match without ad-hoc translation layers.
 */

export type DataSourceType =
  | "open_meteo_forecast"
  | "manual_entry"
  | "sensor_reading"
  | "calculated"
  | "demo";

export type DataQualityLevel = "good" | "partial" | "stale" | "missing";

export type ContractRiskLevel = "low" | "moderate" | "high" | "critical";

export type ContractConfidenceLevel =
  | "low"
  | "medium"
  | "high"
  | "illustrative";

export type ContractRoomType =
  | "bedroom"
  | "living_room"
  | "kitchen"
  | "bathroom"
  | "basement"
  | "storage"
  | "other";

export type ContractGrowthStage =
  | "germination"
  | "seedling"
  | "vegetative"
  | "bud_break"
  | "flowering"
  | "fruiting"
  | "maturation"
  | "harvest_ready";

export type ContractAlertCategory =
  | "crop_dew"
  | "crop_frost"
  | "indoor_condensation"
  | "mould_conditions";

export interface GeoLocationContract {
  latitude: number;
  longitude: number;
  elevation_m?: number | null;
  region_label?: string | null;
}

export interface MeasurementValueContract {
  value: number | null;
  unit: string;
  timestamp: string;
  source: DataSourceType;
  quality: DataQualityLevel;
}

export interface OutdoorEnvironmentalReadingContract {
  timestamp: string;
  temperature_2m_c: number;
  relative_humidity_2m: number;
  dew_point_2m_c?: number | null;
  wind_speed_10m_kmh?: number | null;
  cloud_cover_pct?: number | null;
  precipitation_mm?: number | null;
  soil_temperature_0cm_c?: number | null;
  crop_surface_temperature_c?: number | null;
  source: DataSourceType;
  data_quality: DataQualityLevel;
}

export interface IndoorEnvironmentalReadingContract {
  timestamp: string;
  temperature_c: number;
  relative_humidity: number;
  dew_point_c?: number | null;
  surface_temperature_c?: number | null;
  elevated_humidity_hours?: number | null;
  source: DataSourceType;
  data_quality: DataQualityLevel;
}

export interface FarmProfileContract {
  profile_id: string;
  name: string;
  location: GeoLocationContract;
  crop: string;
  growth_stage: ContractGrowthStage;
  farm_size_acres: number;
  created_at?: string | null;
}

export interface IndoorRoomConfigContract {
  room_id: string;
  room_name: string;
  room_type: ContractRoomType;
  temperature_c: number;
  relative_humidity: number;
  surface_temperature_c?: number | null;
}

export interface IndoorPropertyProfileContract {
  profile_id: string;
  property_name: string;
  rooms: IndoorRoomConfigContract[];
  created_at?: string | null;
}

export interface RecommendationItemContract {
  id: string;
  title: string;
  action: string;
  priority: ContractRiskLevel;
  module: "crop" | "indoor";
  rationale?: string | null;
}

export interface DewLikelihoodAssessmentContract {
  score: number;
  level: ContractRiskLevel;
  explanation: string;
  dew_point_difference_c?: number | null;
}

export interface FrostConditionAssessmentContract {
  score: number;
  level: ContractRiskLevel;
  explanation: string;
  air_temp_not_leaf_temp_notice: string;
}

export interface CropVulnerabilityAssessmentContract {
  level: ContractRiskLevel;
  crop: string;
  growth_stage: ContractGrowthStage;
  notes: string;
}

export interface CropRiskAssessmentResponseContract {
  profile_id: string;
  timestamp: string;
  source: DataSourceType;
  data_quality: DataQualityLevel;
  confidence: ContractConfidenceLevel;
  dew_likelihood: DewLikelihoodAssessmentContract;
  frost_condition: FrostConditionAssessmentContract;
  crop_vulnerability: CropVulnerabilityAssessmentContract;
  recommendations: RecommendationItemContract[];
  limitations: string[];
}

export interface CondensationAssessmentContract {
  score: number;
  level: ContractRiskLevel;
  surface_measurement_available: boolean;
  condensation_margin_c?: number | null;
  explanation: string;
}

export interface MouldConduciveAssessmentContract {
  score: number;
  level: ContractRiskLevel;
  duration_factor: string;
  explanation: string;
}

export interface IndoorRiskAssessmentResponseContract {
  profile_id: string;
  room_id: string;
  timestamp: string;
  source: DataSourceType;
  data_quality: DataQualityLevel;
  confidence: ContractConfidenceLevel;
  condensation_risk: CondensationAssessmentContract;
  mould_conducive_conditions: MouldConduciveAssessmentContract;
  recommendations: RecommendationItemContract[];
  limitations: string[];
}

export interface RiskHistoryRecordContract {
  profile_id: string;
  timestamp: string;
  risk_type: string;
  score: number;
  level: ContractRiskLevel;
  confidence: ContractConfidenceLevel;
  source: DataSourceType;
  module: "crop" | "indoor";
}

export interface AlertRecordContract {
  alert_id: string;
  profile_id: string;
  title: string;
  category: ContractAlertCategory;
  module: "crop" | "indoor";
  severity: ContractRiskLevel;
  location_name: string;
  timestamp: string;
  description: string;
  recommended_action: string;
  source: DataSourceType;
  acknowledged: boolean;
}

export interface WeatherForecastBundleContract {
  location: GeoLocationContract;
  timezone: string;
  utc_offset_seconds: number;
  fetched_at: string;
  source: DataSourceType;
  data_quality: DataQualityLevel;
  missing_variables: string[];
  cached: boolean;
  hourly_readings: OutdoorEnvironmentalReadingContract[];
}

export interface HourlyCropRiskPointContract {
  timestamp: string;
  dew_score: number;
  frost_score: number;
}

export interface CropRiskBundleResultContract {
  assessment: CropRiskAssessmentResponseContract;
  hourly_timeline: HourlyCropRiskPointContract[];
}

export interface IndoorRiskBundleResultContract {
  assessment: IndoorRiskAssessmentResponseContract;
  estimated_dew_point_c: number;
  elevated_humidity_count: number;
}

export interface BackendHealthContract {
  status: string;
  service: string;
  timestamp: string;
  modules: Record<string, string>;
}

export interface StoredProfileEnvelopeContract {
  profile_type: "farm" | "indoor";
  profile: FarmProfileContract | IndoorPropertyProfileContract;
}

export interface ProfilesListResponseContract {
  count: number;
  profiles: StoredProfileEnvelopeContract[];
}

export interface RiskHistoryResponseContract {
  profile_id: string;
  count: number;
  records: RiskHistoryRecordContract[];
}

export interface AlertsResponseContract {
  profile_id: string;
  count: number;
  alerts: AlertRecordContract[];
}

export type SubscriptionStatusContract =
  | "unsubscribed"
  | "pending_confirmation"
  | "confirmed";

export interface AlertSubscriptionRecordContract {
  email?: string | null;
  status: SubscriptionStatusContract;
  subscription_arn?: string | null;
  notify_severities: ContractRiskLevel[];
  indoor_rh_threshold_pct: number;
  updated_at: string;
}
