export * from "./contracts";

export type TemperatureUnit = "C" | "F";

export type RiskLevel = "Low" | "Moderate" | "High" | "Critical";

export type AlertCategory =
  | "Crop Dew"
  | "Crop Frost"
  | "Indoor Condensation"
  | "Mould Conditions";

export type MonitoringModule = "crop" | "indoor";

export type ConfidenceLevel = "Low" | "Moderate" | "Illustrative";

export interface HourlyEnvironmentalPoint {
  time: string;
  temperatureC: number;
  dewPointC: number;
  humidity: number;
  dewScore?: number;
  frostScore?: number;
}

export interface RiskIndicator {
  label: string;
  score: number; // Illustrative 0-100 demo band
  level: RiskLevel;
  confidence: ConfidenceLevel;
  explanation: string;
}

export interface RiskFactorBreakdown {
  factor: string;
  reading: string;
  impact: string;
  severity: RiskLevel;
}

export interface CropProfile {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  coordinatesLabel: string;
  cropType: string;
  growthStage: string;
  areaAcres: number;
  lastUpdated: string;
  dataSourceLabel: string;
  currentTempC: number;
  relativeHumidity: number;
  dewPointC: number;
  overnightMinC: number;
  windKmh: number;
  cloudCoverPct: number;
  soilTempC: number | null;
  dewRisk: RiskIndicator;
  frostRisk: RiskIndicator;
  cropVulnerability: RiskLevel;
  vulnerabilityNote: string;
  whyRiskFactors: RiskFactorBreakdown[];
  recommendations: string[];
  hourlySeries: HourlyEnvironmentalPoint[];
}

export interface IndoorRoomProfile {
  id: string;
  propertyName: string;
  roomName: string;
  roomType: string;
  lastUpdated: string;
  dataSourceLabel: string;
  temperatureC: number;
  relativeHumidity: number;
  estimatedDewPointC: number;
  surfaceTempC: number | null;
  condensationMarginC: number | null;
  condensationRisk: RiskIndicator;
  mouldRisk: RiskIndicator;
  elevatedHumidityHours: number;
  ventilationNote: string;
  preventiveActions: string[];
  historySeries: HourlyEnvironmentalPoint[];
  isSaved?: boolean;
  backendProfileId?: string;
  backendRoomId?: string;
}

export interface EnvironmentalAlert {
  id: string;
  title: string;
  category: AlertCategory;
  module: MonitoringModule;
  severity: RiskLevel;
  locationName: string;
  timestamp: string;
  description: string;
  recommendedAction: string;
  isMock: boolean;
}

export interface OverviewLocation {
  id: string;
  name: string;
  region: string;
  cropProfileId: string;
  indoorRoomId: string;
  summaryNote: string;
}

export interface CustomLocationPreference {
  name: string;
  latitude: number;
  longitude: number;
}

export interface OperatorProfile {
  id: string;
  profileName: string;
  role: string;
  organization: string;
  email: string;
  isDemo?: boolean;
}

export interface UserPreferences {
  profileName: string;
  role: string;
  organization: string;
  email: string;
  preferredLocationId: string;
  customLocation?: CustomLocationPreference | null;
  temperatureUnit: TemperatureUnit;
  notifyCritical: boolean;
  notifyHigh: boolean;
  notifyOvernightFrost: boolean;
  notifyIndoorHumidity: boolean;
  quietHoursEnabled: boolean;
  showDemoBanner: boolean;
  defaultModuleView: "overview" | "crop-guard" | "indoor-guard";
}
