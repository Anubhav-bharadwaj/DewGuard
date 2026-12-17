import type { RiskLevel, TemperatureUnit } from "@/types";

export function convertTemperature(tempC: number, unit: TemperatureUnit): number {
  if (unit === "F") {
    return Number(((tempC * 9) / 5 + 32).toFixed(1));
  }
  return Number(tempC.toFixed(1));
}

export function formatTemperature(tempC: number, unit: TemperatureUnit): string {
  const val = convertTemperature(tempC, unit);
  return `${val.toFixed(1)}°${unit}`;
}

export function formatTemperatureDelta(deltaC: number, unit: TemperatureUnit): string {
  const val = unit === "F" ? (deltaC * 9) / 5 : deltaC;
  return `${val.toFixed(1)}°${unit}`;
}

export function getRiskStyles(level: RiskLevel): {
  badgeClass: string;
  dotClass: string;
  strokeColor: string;
  surfaceTint: string;
  textColor: string;
} {
  switch (level) {
    case "Low":
      return {
        badgeClass: "bg-[#B7E4C7]/55 text-[#123B2A] border-[#238B57]/25",
        dotClass: "bg-[#238B57]",
        strokeColor: "#238B57",
        surfaceTint: "bg-[#EDF5EF]",
        textColor: "text-[#123B2A]",
      };
    case "Moderate":
      return {
        badgeClass: "bg-[#F4B942]/20 text-[#7A5200] border-[#F4B942]/50",
        dotClass: "bg-[#F4B942]",
        strokeColor: "#F4B942",
        surfaceTint: "bg-[#FEF8E8]",
        textColor: "text-[#7A5200]",
      };
    case "High":
      return {
        badgeClass: "bg-[#F4B942]/35 text-[#8A3B08] border-[#E87A30]/45",
        dotClass: "bg-[#E87A30]",
        strokeColor: "#E87A30",
        surfaceTint: "bg-[#FFF3EA]",
        textColor: "text-[#8A3B08]",
      };
    case "Critical":
      return {
        badgeClass: "bg-[#E45B5B]/15 text-[#9B1C1C] border-[#E45B5B]/45",
        dotClass: "bg-[#E45B5B]",
        strokeColor: "#E45B5B",
        surfaceTint: "bg-[#FDF0F0]",
        textColor: "text-[#9B1C1C]",
      };
  }
}
