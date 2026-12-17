import type { CropProfile } from "@/types";

export const MOCK_CROP_PROFILES: CropProfile[] = [
  {
    id: "crop-north-valley",
    name: "Greenfield Plot A — North Valley",
    region: "Lucknow Basin (Demo Profile)",
    latitude: 26.8467,
    longitude: 80.9462,
    coordinatesLabel: "26.85°N, 80.95°E (Demo)",
    cropType: "Winter Wheat",
    growthStage: "Tillering / Early Stem",
    areaAcres: 12.5,
    lastUpdated: "Demo snapshot · Today, 05:30 IST",
    dataSourceLabel: "Demo Weather Simulation",
    currentTempC: 6.4,
    relativeHumidity: 89,
    dewPointC: 4.7,
    overnightMinC: 3.1,
    windKmh: 4.2,
    cloudCoverPct: 14,
    soilTempC: 8.2,
    dewRisk: {
      label: "Dew Likelihood",
      score: 72,
      level: "High",
      confidence: "Illustrative",
      explanation:
        "Air temperature (6.4°C) is within 1.7°C of the demo dew point under calm wind and clear skies, favouring heavy leaf moisture.",
    },
    frostRisk: {
      label: "Frost Condition",
      score: 38,
      level: "Moderate",
      confidence: "Illustrative",
      explanation:
        "Overnight 2m air temperature stays above freezing (3.1°C), though clear skies may cool exposed leaf tips further. Air temp alone does not confirm frost.",
    },
    cropVulnerability: "Moderate",
    vulnerabilityNote:
      "Winter wheat at tillering handles light dew well, but prolonged overnight leaf wetness raises foliar fungal pressure if morning drying is slow.",
    whyRiskFactors: [
      {
        factor: "Narrow Dew-Point Spread",
        reading: "1.7°C spread",
        impact:
          "Air is close to saturation; slight radiative cooling at leaf surfaces can trigger visible dew deposition.",
        severity: "High",
      },
      {
        factor: "Low Nighttime Wind Speed",
        reading: "4.2 km/h",
        impact:
          "Light air movement limits vertical mixing, allowing cool moist air to settle near the canopy.",
        severity: "Moderate",
      },
      {
        factor: "Low Cloud Cover",
        reading: "14% cloud cover",
        impact:
          "Clear sky accelerates outgoing longwave radiation, cooling crop leaves faster than 2m shelter air.",
        severity: "Moderate",
      },
      {
        factor: "2m Air vs. Leaf Surface",
        reading: "Not directly measured",
        impact:
          "Forecast air temperature at 2m can run warmer than exposed crop canopies on calm nights.",
        severity: "Low",
      },
    ],
    recommendations: [
      "Delay early-morning foliar spray applications until surface moisture evaporates after sunrise.",
      "Inspect low-lying drainage pockets where cool air pools fastest before 07:00.",
      "Monitor morning wind pickup to verify canopy drying duration.",
    ],
    hourlySeries: [
      { time: "12:00", temperatureC: 17.8, dewPointC: 6.2, humidity: 46, dewScore: 14, frostScore: 5 },
      { time: "14:00", temperatureC: 19.1, dewPointC: 6.0, humidity: 42, dewScore: 12, frostScore: 4 },
      { time: "16:00", temperatureC: 17.4, dewPointC: 6.4, humidity: 48, dewScore: 18, frostScore: 6 },
      { time: "18:00", temperatureC: 13.8, dewPointC: 6.8, humidity: 63, dewScore: 34, frostScore: 12 },
      { time: "20:00", temperatureC: 10.9, dewPointC: 6.5, humidity: 74, dewScore: 49, frostScore: 19 },
      { time: "22:00", temperatureC: 9.1, dewPointC: 6.1, humidity: 81, dewScore: 60, frostScore: 24 },
      { time: "00:00", temperatureC: 7.9, dewPointC: 5.6, humidity: 85, dewScore: 66, frostScore: 29 },
      { time: "02:00", temperatureC: 7.0, dewPointC: 5.1, humidity: 87, dewScore: 70, frostScore: 34 },
      { time: "04:00", temperatureC: 6.4, dewPointC: 4.7, humidity: 89, dewScore: 72, frostScore: 38 },
      { time: "06:00", temperatureC: 5.8, dewPointC: 4.4, humidity: 91, dewScore: 76, frostScore: 41 },
      { time: "08:00", temperatureC: 8.6, dewPointC: 5.2, humidity: 79, dewScore: 52, frostScore: 22 },
      { time: "10:00", temperatureC: 13.2, dewPointC: 5.8, humidity: 61, dewScore: 28, frostScore: 9 },
    ],
  },
  {
    id: "crop-east-orchard",
    name: "East Ridge Orchard — Terrace 2",
    region: "Himachal Foothills (Demo Profile)",
    latitude: 31.1048,
    longitude: 77.1734,
    coordinatesLabel: "31.10°N, 77.17°E (Demo)",
    cropType: "Apple Blossom",
    growthStage: "Tight Cluster / Early Bud Break",
    areaAcres: 6.0,
    lastUpdated: "Demo snapshot · Today, 05:30 IST",
    dataSourceLabel: "Demo Weather Simulation",
    currentTempC: 1.6,
    relativeHumidity: 84,
    dewPointC: -0.8,
    overnightMinC: 0.4,
    windKmh: 2.8,
    cloudCoverPct: 8,
    soilTempC: 3.9,
    dewRisk: {
      label: "Dew / Hoar Moisture",
      score: 61,
      level: "Moderate",
      confidence: "Illustrative",
      explanation:
        "Moderate saturation proximity (2.4°C spread), with moisture likely depositing as cold dew or light frost film near dawn.",
    },
    frostRisk: {
      label: "Frost Condition",
      score: 82,
      level: "Critical",
      confidence: "Illustrative",
      explanation:
        "Near-freezing air (1.6°C, overnight min 0.4°C) paired with 8% cloud cover and calm wind creates strong radiative cooling risk at bud level.",
    },
    cropVulnerability: "Critical",
    vulnerabilityNote:
      "Swelling apple buds lose cold hardiness rapidly; radiative cooling below 0°C at bud height can damage emerging floral tissue.",
    whyRiskFactors: [
      {
        factor: "Near-Freezing Minimum",
        reading: "0.4°C overnight min",
        impact:
          "Radiative cooling on exposed buds commonly drops tissue temperature 1–2°C below sheltered 2m air.",
        severity: "Critical",
      },
      {
        factor: "Clear Night Sky",
        reading: "8% cloud cover",
        impact:
          "Minimal cloud blanket allows rapid heat loss from orchard canopy toward the night sky.",
        severity: "High",
      },
      {
        factor: "Very Calm Wind",
        reading: "2.8 km/h",
        impact:
          "Stagnant cold air drains down terrace slopes and pools around lower branches.",
        severity: "High",
      },
      {
        factor: "Sensitive Growth Stage",
        reading: "Early Bud Break",
        impact:
          "Developing flower buds are substantially more frost-sensitive than dormant winter wood.",
        severity: "Critical",
      },
    ],
    recommendations: [
      "Check lower terrace rows first for cold-air pooling and consider orchard fan or micro-sprinkler readiness if active frost protection is installed.",
      "Avoid cultivating or disturbing bare soil between rows today; compact moist soil retains daytime heat better.",
      "Verify bud tissue temperature directly on-site before assuming forecast safety.",
    ],
    hourlySeries: [
      { time: "12:00", temperatureC: 11.4, dewPointC: 0.8, humidity: 48, dewScore: 18, frostScore: 16 },
      { time: "14:00", temperatureC: 12.6, dewPointC: 0.4, humidity: 43, dewScore: 14, frostScore: 14 },
      { time: "16:00", temperatureC: 10.2, dewPointC: 0.5, humidity: 51, dewScore: 22, frostScore: 22 },
      { time: "18:00", temperatureC: 6.4, dewPointC: 0.2, humidity: 64, dewScore: 36, frostScore: 42 },
      { time: "20:00", temperatureC: 4.1, dewPointC: -0.1, humidity: 74, dewScore: 46, frostScore: 58 },
      { time: "22:00", temperatureC: 2.9, dewPointC: -0.3, humidity: 79, dewScore: 53, frostScore: 68 },
      { time: "00:00", temperatureC: 2.1, dewPointC: -0.5, humidity: 82, dewScore: 57, frostScore: 76 },
      { time: "02:00", temperatureC: 1.8, dewPointC: -0.6, humidity: 83, dewScore: 59, frostScore: 80 },
      { time: "04:00", temperatureC: 1.6, dewPointC: -0.8, humidity: 84, dewScore: 61, frostScore: 82 },
      { time: "06:00", temperatureC: 0.9, dewPointC: -1.0, humidity: 87, dewScore: 64, frostScore: 86 },
      { time: "08:00", temperatureC: 3.8, dewPointC: -0.2, humidity: 75, dewScore: 45, frostScore: 54 },
      { time: "10:00", temperatureC: 8.2, dewPointC: 0.5, humidity: 58, dewScore: 26, frostScore: 24 },
    ],
  },
  {
    id: "crop-riverbed-potato",
    name: "Riverbed Field 3 — South Strip",
    region: "Central Plains (Demo Profile)",
    latitude: 27.1767,
    longitude: 78.0081,
    coordinatesLabel: "27.18°N, 78.02°E (Demo)",
    cropType: "Potato",
    growthStage: "Vegetative Canopy",
    areaAcres: 8.2,
    lastUpdated: "Demo snapshot · Today, 05:30 IST",
    dataSourceLabel: "Demo Weather Simulation",
    currentTempC: 12.1,
    relativeHumidity: 74,
    dewPointC: 7.6,
    overnightMinC: 10.4,
    windKmh: 9.6,
    cloudCoverPct: 48,
    soilTempC: 13.4,
    dewRisk: {
      label: "Dew Likelihood",
      score: 34,
      level: "Moderate",
      confidence: "Illustrative",
      explanation:
        "A 4.5°C dew-point spread and steady 9.6 km/h breeze keep heavy prolonged dew formation limited.",
    },
    frostRisk: {
      label: "Frost Condition",
      score: 8,
      level: "Low",
      confidence: "Illustrative",
      explanation:
        "Temperatures remain well above freezing (overnight min 10.4°C) with partial cloud cover.",
    },
    cropVulnerability: "Low",
    vulnerabilityNote:
      "Current conditions present low frost exposure and only brief morning moisture near dense lower leaves.",
    whyRiskFactors: [
      {
        factor: "Healthy Dew-Point Margin",
        reading: "4.5°C spread",
        impact:
          "Sufficient gap between air temperature and dew point limits sustained surface condensation.",
        severity: "Low",
      },
      {
        factor: "Moderate Canopy Breeze",
        reading: "9.6 km/h",
        impact:
          "Air circulation mixes boundary layer air and speeds morning leaf drying.",
        severity: "Low",
      },
      {
        factor: "Partial Cloud Cover",
        reading: "48% cloud cover",
        impact:
          "Clouds trap outgoing thermal radiation, moderating overnight cooling.",
        severity: "Low",
      },
    ],
    recommendations: [
      "Normal field schedule can proceed; no protective frost action indicated by demo data.",
      "Continue routine scouting of dense lower potato foliage after irrigation cycles.",
    ],
    hourlySeries: [
      { time: "12:00", temperatureC: 21.2, dewPointC: 8.1, humidity: 43, dewScore: 10, frostScore: 2 },
      { time: "14:00", temperatureC: 22.8, dewPointC: 7.9, humidity: 38, dewScore: 8, frostScore: 2 },
      { time: "16:00", temperatureC: 21.5, dewPointC: 8.0, humidity: 42, dewScore: 11, frostScore: 2 },
      { time: "18:00", temperatureC: 18.0, dewPointC: 8.2, humidity: 53, dewScore: 19, frostScore: 4 },
      { time: "20:00", temperatureC: 15.6, dewPointC: 8.0, humidity: 61, dewScore: 24, frostScore: 5 },
      { time: "22:00", temperatureC: 14.1, dewPointC: 7.9, humidity: 66, dewScore: 28, frostScore: 6 },
      { time: "00:00", temperatureC: 13.0, dewPointC: 7.8, humidity: 70, dewScore: 31, frostScore: 7 },
      { time: "02:00", temperatureC: 12.4, dewPointC: 7.7, humidity: 73, dewScore: 33, frostScore: 8 },
      { time: "04:00", temperatureC: 12.1, dewPointC: 7.6, humidity: 74, dewScore: 34, frostScore: 8 },
      { time: "06:00", temperatureC: 11.4, dewPointC: 7.4, humidity: 76, dewScore: 37, frostScore: 9 },
      { time: "08:00", temperatureC: 14.6, dewPointC: 7.8, humidity: 64, dewScore: 25, frostScore: 5 },
      { time: "10:00", temperatureC: 18.5, dewPointC: 8.0, humidity: 50, dewScore: 14, frostScore: 3 },
    ],
  },
];
