import { MOCK_CROP_PROFILES } from "@/data/mockCropData";
import { MOCK_INDOOR_ROOMS } from "@/data/mockIndoorData";
import { OVERVIEW_LOCATIONS } from "@/data/mockAlertsData";
import { CUSTOM_LOCATION_ID } from "@/lib/geocoding";
import type {
  CropProfile,
  CustomLocationPreference,
  FarmProfileContract,
  IndoorPropertyProfileContract,
  IndoorRoomProfile,
} from "@/types";

export interface SelectableLocationOption {
  id: string;
  label: string;
  region: string;
  summaryNote: string;
  cropProfile: CropProfile;
  indoorRoom: IndoorRoomProfile;
  kind: "demo" | "custom" | "saved-farm";
}

function titleCaseWords(input: string): string {
  return input
    .replaceAll("_", " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function farmContractToCropProfile(fp: FarmProfileContract): CropProfile {
  const template = MOCK_CROP_PROFILES[0];
  const lat = fp.location.latitude;
  const lon = fp.location.longitude;
  const regionLabel =
    fp.location.region_label?.trim() ||
    `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;

  return {
    ...template,
    id: fp.profile_id,
    name: fp.name,
    region: regionLabel,
    coordinatesLabel: `${Math.abs(lat).toFixed(2)}° ${
      lat >= 0 ? "N" : "S"
    }, ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? "E" : "W"}`,
    latitude: lat,
    longitude: lon,
    cropType: titleCaseWords(fp.crop),
    growthStage: titleCaseWords(fp.growth_stage),
    areaAcres: fp.farm_size_acres,
    dataSourceLabel: "Saved DynamoDB Farm + Open-Meteo",
  };
}

export function customPreferenceToCropProfile(
  custom: CustomLocationPreference
): CropProfile {
  const template = MOCK_CROP_PROFILES[0];
  return {
    ...template,
    id: CUSTOM_LOCATION_ID,
    name: custom.name || "Custom Default Location",
    region: custom.name || "Custom Location",
    coordinatesLabel: `${Math.abs(custom.latitude).toFixed(2)}° ${
      custom.latitude >= 0 ? "N" : "S"
    }, ${Math.abs(custom.longitude).toFixed(2)}° ${
      custom.longitude >= 0 ? "E" : "W"
    }`,
    latitude: custom.latitude,
    longitude: custom.longitude,
    dataSourceLabel: "Custom Location + Open-Meteo",
  };
}

export function buildSelectableLocations(
  customLocation: CustomLocationPreference | null | undefined,
  savedFarms: FarmProfileContract[]
): SelectableLocationOption[] {
  const demoOptions: SelectableLocationOption[] = OVERVIEW_LOCATIONS.map(
    (loc) => {
      const cropProfile =
        MOCK_CROP_PROFILES.find((c) => c.id === loc.cropProfileId) ??
        MOCK_CROP_PROFILES[0];
      const indoorRoom =
        MOCK_INDOOR_ROOMS.find((r) => r.id === loc.indoorRoomId) ??
        MOCK_INDOOR_ROOMS[0];
      return {
        id: loc.id,
        label: loc.name,
        region: loc.region,
        summaryNote: loc.summaryNote,
        cropProfile,
        indoorRoom,
        kind: "demo",
      };
    }
  );

  const savedFarmOptions: SelectableLocationOption[] = savedFarms.map((fp) => {
    const cropProfile = farmContractToCropProfile(fp);
    return {
      id: fp.profile_id,
      label: `${fp.name} (${cropProfile.region})`,
      region: cropProfile.region,
      summaryNote: `Saved plot (${cropProfile.cropType}, ${cropProfile.growthStage}) paired with indoor baseline telemetry.`,
      cropProfile,
      indoorRoom: MOCK_INDOOR_ROOMS[0],
      kind: "saved-farm",
    };
  });

  const customOption: SelectableLocationOption[] = customLocation
    ? [
        {
          id: CUSTOM_LOCATION_ID,
          label: `${customLocation.name} (Custom Default)`,
          region: customLocation.name,
          summaryNote: `Custom location (${customLocation.latitude.toFixed(
            2
          )}°, ${customLocation.longitude.toFixed(
            2
          )}°) paired with indoor baseline telemetry.`,
          cropProfile: customPreferenceToCropProfile(customLocation),
          indoorRoom: MOCK_INDOOR_ROOMS[0],
          kind: "custom",
        },
      ]
    : [];

  return [...customOption, ...savedFarmOptions, ...demoOptions];
}

export function resolveSelectedLocation(
  preferredLocationId: string,
  customLocation: CustomLocationPreference | null | undefined,
  savedFarms: FarmProfileContract[]
): SelectableLocationOption {
  const options = buildSelectableLocations(customLocation, savedFarms);
  const exact = options.find((opt) => opt.id === preferredLocationId);
  if (exact) return exact;

  // Fall back to custom if user selected loc-custom or first demo location
  const demoFallback = options.find((opt) => opt.kind === "demo");
  return demoFallback ?? options[0];
}

export function estimateDewPointC(tempC: number, relativeHumidity: number): number {
  const safeRh = Math.max(1, Math.min(100, relativeHumidity));
  const a = 17.625;
  const b = 243.04;
  const alpha =
    Math.log(safeRh / 100) + (a * tempC) / (b + tempC);
  return Number(((b * alpha) / (a - alpha)).toFixed(1));
}

export function indoorContractToRoomProfiles(
  ip: IndoorPropertyProfileContract
): IndoorRoomProfile[] {
  const template = MOCK_INDOOR_ROOMS[0];
  return ip.rooms.map((rm) => {
    const dewPointC = estimateDewPointC(
      rm.temperature_c,
      rm.relative_humidity
    );
    const surfaceTempC =
      rm.surface_temperature_c !== undefined ? rm.surface_temperature_c : null;
    const marginC =
      surfaceTempC !== null
        ? Number((surfaceTempC - dewPointC).toFixed(1))
        : null;

    return {
      ...template,
      id: `${ip.profile_id}-${rm.room_id}`,
      backendProfileId: ip.profile_id,
      backendRoomId: rm.room_id,
      isSaved: true,
      propertyName: ip.property_name,
      roomName: rm.room_name,
      roomType: titleCaseWords(rm.room_type),
      lastUpdated: ip.created_at
        ? `Saved ${ip.created_at.slice(0, 16).replace("T", " ")} UTC`
        : "Saved in DynamoDB",
      dataSourceLabel: "Saved DynamoDB Room",
      temperatureC: rm.temperature_c,
      relativeHumidity: rm.relative_humidity,
      estimatedDewPointC: dewPointC,
      surfaceTempC,
      condensationMarginC: marginC,
      elevatedHumidityHours: rm.relative_humidity >= 70 ? 1 : 0,
      ventilationNote: surfaceTempC !== null
        ? "Surface temperature probe registered for condensation margin checks."
        : "No surface probe configured; condensation risk uses air and humidity thresholds.",
      historySeries: [
        {
          time: "Saved",
          temperatureC: Number(rm.temperature_c.toFixed(1)),
          dewPointC,
          humidity: Math.round(rm.relative_humidity),
        },
      ],
    };
  });
}
