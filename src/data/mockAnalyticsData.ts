export interface DailyRiskHistoryPoint {
  day: string;
  cropDewAvg: number;
  cropFrostPeak: number;
  indoorCondensationPeak: number;
  indoorMouldHours: number;
  module: "crop" | "indoor";
}

export interface AnalyticsHistoryRecord {
  id: string;
  timestamp: string;
  profileName: string;
  module: "crop" | "indoor";
  riskType: string;
  score: number;
  level: "Low" | "Moderate" | "High" | "Critical";
  confidence: string;
  source: string;
}

export const MOCK_DAILY_RISK_TRENDS: DailyRiskHistoryPoint[] = [
  {
    day: "Mon",
    cropDewAvg: 48,
    cropFrostPeak: 22,
    indoorCondensationPeak: 52,
    indoorMouldHours: 3,
    module: "crop",
  },
  {
    day: "Tue",
    cropDewAvg: 55,
    cropFrostPeak: 28,
    indoorCondensationPeak: 58,
    indoorMouldHours: 4,
    module: "crop",
  },
  {
    day: "Wed",
    cropDewAvg: 63,
    cropFrostPeak: 41,
    indoorCondensationPeak: 64,
    indoorMouldHours: 6,
    module: "indoor",
  },
  {
    day: "Thu",
    cropDewAvg: 59,
    cropFrostPeak: 54,
    indoorCondensationPeak: 69,
    indoorMouldHours: 7,
    module: "indoor",
  },
  {
    day: "Fri",
    cropDewAvg: 68,
    cropFrostPeak: 72,
    indoorCondensationPeak: 74,
    indoorMouldHours: 8,
    module: "crop",
  },
  {
    day: "Sat",
    cropDewAvg: 71,
    cropFrostPeak: 82,
    indoorCondensationPeak: 79,
    indoorMouldHours: 9,
    module: "indoor",
  },
  {
    day: "Sun",
    cropDewAvg: 72,
    cropFrostPeak: 38,
    indoorCondensationPeak: 76,
    indoorMouldHours: 8,
    module: "crop",
  },
];

export const MOCK_RISK_HISTORY_RECORDS: AnalyticsHistoryRecord[] = [
  {
    id: "hist-01",
    timestamp: "Demo · Today, 05:30 IST",
    profileName: "East Ridge Orchard — Terrace 2",
    module: "crop",
    riskType: "Frost Condition",
    score: 82,
    level: "Critical",
    confidence: "Illustrative",
    source: "Demo Weather Simulation",
  },
  {
    id: "hist-02",
    timestamp: "Demo · Today, 05:25 IST",
    profileName: "Oakridge Residence — North Bedroom",
    module: "indoor",
    riskType: "Condensation Risk",
    score: 79,
    level: "Critical",
    confidence: "Illustrative",
    source: "Mock Indoor Sensor",
  },
  {
    id: "hist-03",
    timestamp: "Demo · Today, 05:30 IST",
    profileName: "Greenfield Plot A — North Valley",
    module: "crop",
    riskType: "Dew Likelihood",
    score: 72,
    level: "High",
    confidence: "Illustrative",
    source: "Demo Weather Simulation",
  },
  {
    id: "hist-04",
    timestamp: "Demo · Today, 04:00 IST",
    profileName: "Oakridge Residence — North Bedroom",
    module: "indoor",
    riskType: "Mould-Conducive Conditions",
    score: 66,
    level: "High",
    confidence: "Illustrative",
    source: "Mock Indoor Sensor",
  },
  {
    id: "hist-05",
    timestamp: "Demo · Yesterday, 20:15 IST",
    profileName: "Oakridge Residence — Kitchen & Utility",
    module: "indoor",
    riskType: "Condensation Risk (Estimated)",
    score: 54,
    level: "Moderate",
    confidence: "Low (No Surface Probe)",
    source: "Mock Indoor Sensor",
  },
  {
    id: "hist-06",
    timestamp: "Demo · Yesterday, 06:00 IST",
    profileName: "Riverbed Field 3 — South Strip",
    module: "crop",
    riskType: "Dew Likelihood",
    score: 34,
    level: "Moderate",
    confidence: "Illustrative",
    source: "Demo Weather Simulation",
  },
  {
    id: "hist-07",
    timestamp: "Demo · Yesterday, 18:00 IST",
    profileName: "Greenfield Packhouse — Grain Store",
    module: "indoor",
    riskType: "Mould-Conducive Conditions",
    score: 24,
    level: "Low",
    confidence: "Illustrative",
    source: "Mock Indoor Sensor",
  },
];
