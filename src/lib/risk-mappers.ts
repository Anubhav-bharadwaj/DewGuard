import type {
  ConfidenceLevel,
  ContractConfidenceLevel,
  ContractGrowthStage,
  ContractRiskLevel,
  ContractRoomType,
  OutdoorEnvironmentalReadingContract,
  RiskLevel,
} from "@/types";

export function formatHourLabel(isoTimestamp: string): string {
  const match = isoTimestamp.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : isoTimestamp.slice(11, 16);
}

export function selectCurrentForecastIndex(
  readings: OutdoorEnvironmentalReadingContract[]
): number {
  const nowMs = Date.now();
  let bestIdx = 0;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (let i = 0; i < readings.length; i++) {
    const parsed = Date.parse(readings[i].timestamp);
    if (!Number.isNaN(parsed)) {
      const diff = Math.abs(parsed - nowMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
  }
  return bestIdx;
}

export function toUiRiskLevel(level: ContractRiskLevel): RiskLevel {
  switch (level) {
    case "low":
      return "Low";
    case "moderate":
      return "Moderate";
    case "high":
      return "High";
    case "critical":
      return "Critical";
  }
}

export function toUiConfidence(conf: ContractConfidenceLevel): ConfidenceLevel {
  switch (conf) {
    case "low":
      return "Low";
    case "medium":
    case "high":
      return "Moderate";
    case "illustrative":
      return "Illustrative";
  }
}

export function mapCropTypeToContract(cropType: string): string {
  const lower = cropType.toLowerCase();
  if (lower.includes("wheat")) return "wheat";
  if (lower.includes("apple")) return "apple";
  if (lower.includes("potato")) return "potato";
  if (lower.includes("tomato")) return "tomato";
  if (lower.includes("mustard")) return "mustard";
  if (lower.includes("grape")) return "grape";
  return lower;
}

export function mapStageToContract(stage: string): ContractGrowthStage {
  const lower = stage.toLowerCase();
  if (lower.includes("bud")) return "bud_break";
  if (lower.includes("flower")) return "flowering";
  if (lower.includes("seedling")) return "seedling";
  if (lower.includes("germinat")) return "germination";
  if (lower.includes("fruit")) return "fruiting";
  if (lower.includes("matur")) return "maturation";
  if (lower.includes("harvest")) return "harvest_ready";
  return "vegetative";
}

export function mapRoomTypeToContract(roomType: string): ContractRoomType {
  const lower = roomType.toLowerCase();
  if (lower.includes("bedroom")) return "bedroom";
  if (lower.includes("kitchen")) return "kitchen";
  if (lower.includes("bath")) return "bathroom";
  if (lower.includes("storage") || lower.includes("basement")) return "storage";
  if (lower.includes("living")) return "living_room";
  return "other";
}
