import type { EnvironmentalAlert, OverviewLocation } from "@/types";

export const OVERVIEW_LOCATIONS: OverviewLocation[] = [
  {
    id: "loc-north-valley",
    name: "Greenfield Plot A & Oakridge Residence",
    region: "North Valley · Demo Dual Profile",
    cropProfileId: "crop-north-valley",
    indoorRoomId: "room-north-bedroom",
    summaryNote:
      "Demonstrates high morning dew likelihood outdoors paired with cold-window condensation risk indoors.",
  },
  {
    id: "loc-east-orchard",
    name: "East Ridge Orchard & Utility Suite",
    region: "Foothills · Demo Dual Profile",
    cropProfileId: "crop-east-orchard",
    indoorRoomId: "room-kitchen-utility",
    summaryNote:
      "Demonstrates critical near-freezing orchard frost exposure and indoor monitoring without a surface sensor.",
  },
  {
    id: "loc-riverbed-store",
    name: "Riverbed Field 3 & Packhouse Store",
    region: "Central Plains · Demo Dual Profile",
    cropProfileId: "crop-riverbed-potato",
    indoorRoomId: "room-storage-basement",
    summaryNote:
      "Demonstrates stable baseline conditions across both outdoor crop canopy and indoor grain storage.",
  },
];

export const MOCK_ALERTS: EnvironmentalAlert[] = [
  {
    id: "alert-01",
    title: "Near-Freezing Radiative Cooling at Bud Break",
    category: "Crop Frost",
    module: "crop",
    severity: "Critical",
    locationName: "East Ridge Orchard — Terrace 2",
    timestamp: "Demo · Today, 05:15 IST",
    description:
      "Illustrative overnight minimum reached 0.4°C under 8% cloud cover and 2.8 km/h wind. Exposed apple buds may cool below shelter air temperature.",
    recommendedAction:
      "Inspect low terrace rows and verify on-site bud temperature before sunrise.",
    isMock: true,
  },
  {
    id: "alert-02",
    title: "Window Surface Below Estimated Indoor Dew Point",
    category: "Indoor Condensation",
    module: "indoor",
    severity: "Critical",
    locationName: "Oakridge Residence — North Bedroom",
    timestamp: "Demo · Today, 04:45 IST",
    description:
      "Demo surface probe (11.8°C) dropped 0.7°C below estimated room dew point (12.5°C) at 74% RH, indicating likely condensation along glass edges.",
    recommendedAction:
      "Purge-ventilate for 10–15 minutes and wipe moisture from timber window sills.",
    isMock: true,
  },
  {
    id: "alert-03",
    title: "Narrow Dew-Point Spread on Winter Wheat",
    category: "Crop Dew",
    module: "crop",
    severity: "High",
    locationName: "Greenfield Plot A — North Valley",
    timestamp: "Demo · Today, 04:10 IST",
    description:
      "Air temperature (6.4°C) sits within 1.7°C of dew point with 89% relative humidity and light breeze, favouring prolonged morning leaf wetness.",
    recommendedAction:
      "Postpone morning foliar applications until canopy surfaces dry cleanly.",
    isMock: true,
  },
  {
    id: "alert-04",
    title: "Sustained Elevated Humidity (>70% for 9h)",
    category: "Mould Conditions",
    module: "indoor",
    severity: "High",
    locationName: "Oakridge Residence — North Bedroom",
    timestamp: "Demo · Today, 03:30 IST",
    description:
      "Indoor relative humidity remained above 70% for 9 consecutive demo hours. Represents mould-conducive moisture persistence, not confirmed mould.",
    recommendedAction:
      "Increase passive air exchange and inspect shaded exterior wall corners.",
    isMock: true,
  },
  {
    id: "alert-05",
    title: "Post-Cooking Humidity Spike (No Surface Probe)",
    category: "Indoor Condensation",
    module: "indoor",
    severity: "Moderate",
    locationName: "Oakridge Residence — Kitchen & Utility",
    timestamp: "Demo · Yesterday, 20:15 IST",
    description:
      "Relative humidity peaked at 71% during evening cooking. Surface temperature is unmeasured; cold perimeter walls could approach dew point.",
    recommendedAction:
      "Run extractor fan for 15 minutes after cooking and crack a nearby vent.",
    isMock: true,
  },
  {
    id: "alert-06",
    title: "Moderate Morning Moisture in Lower Potato Canopy",
    category: "Crop Dew",
    module: "crop",
    severity: "Moderate",
    locationName: "Riverbed Field 3 — South Strip",
    timestamp: "Demo · Yesterday, 06:00 IST",
    description:
      "Illustrative 4.5°C dew-point spread paired with moderate breeze suggests brief morning dew inside dense lower foliage only.",
    recommendedAction:
      "Continue routine scouting; no immediate intervention flagged.",
    isMock: true,
  },
  {
    id: "alert-07",
    title: "Packhouse Storage Margin Healthy",
    category: "Mould Conditions",
    module: "indoor",
    severity: "Low",
    locationName: "Greenfield Packhouse — Grain Store",
    timestamp: "Demo · Yesterday, 18:00 IST",
    description:
      "Wall surface remains 5.3°C above estimated dew point with steady 61% RH across the 24-hour demonstration period.",
    recommendedAction:
      "Maintain existing passive louver ventilation schedule.",
    isMock: true,
  },
];
