import type { NextRequest } from "next/server";
import type {
  DataQualityLevel,
  OutdoorEnvironmentalReadingContract,
  WeatherForecastBundleContract,
} from "@/types";
import {
  isValidHumidity,
  isValidLatitude,
  isValidLongitude,
  isValidOutdoorTempC,
} from "@/lib/validation";

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";
const CACHE_TTL_MS = 10 * 60 * 1000;

const HOURLY_VARS = [
  "temperature_2m",
  "relative_humidity_2m",
  "dew_point_2m",
  "wind_speed_10m",
  "cloud_cover",
  "precipitation",
  "soil_temperature_0cm",
] as const;

const OPTIONAL_VARS = [
  "dew_point_2m",
  "wind_speed_10m",
  "cloud_cover",
  "precipitation",
  "soil_temperature_0cm",
] as const;

interface CacheEntry {
  cachedAt: number;
  bundle: WeatherForecastBundleContract;
}

const forecastCache = new Map<string, CacheEntry>();

function formatOffsetSuffix(offsetSeconds: number): string {
  if (offsetSeconds === 0) return "Z";
  const sign = offsetSeconds >= 0 ? "+" : "-";
  const abs = Math.abs(offsetSeconds);
  const hours = String(Math.floor(abs / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((abs % 3600) / 60)).padStart(2, "0");
  return `${sign}${hours}:${minutes}`;
}

function normalizeOpenMeteoTimestamp(
  raw: string,
  offsetSeconds: number
): string {
  if (raw.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(raw)) {
    return raw;
  }
  const suffix = formatOffsetSuffix(offsetSeconds);
  return raw.length === 16 ? `${raw}:00${suffix}` : `${raw}${suffix}`;
}

function getOptionalNumber(
  series: unknown,
  idx: number
): number | null {
  if (!Array.isArray(series)) return null;
  const val = series[idx];
  if (val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const rawLat = searchParams.get("lat");
  const rawLon = searchParams.get("lon");
  const regionLabel = searchParams.get("label");
  const rawDays = searchParams.get("days") ?? "2";
  const bypassCache = searchParams.get("refresh") === "1";

  if (rawLat === null || rawLon === null) {
    return Response.json(
      {
        error: "Both 'lat' and 'lon' query parameters are required.",
        code: "MISSING_COORDINATES",
      },
      { status: 400 }
    );
  }

  const lat = Number(rawLat);
  const lon = Number(rawLon);
  const forecastDays = Number(rawDays);

  if (!isValidLatitude(lat) || !isValidLongitude(lon)) {
    return Response.json(
      {
        error: "Coordinates out of range (lat: -90..90, lon: -180..180).",
        code: "INVALID_COORDINATES",
      },
      { status: 400 }
    );
  }

  if (!Number.isInteger(forecastDays) || forecastDays < 1 || forecastDays > 7) {
    return Response.json(
      {
        error: "'days' must be an integer between 1 and 7.",
        code: "INVALID_FORECAST_DAYS",
      },
      { status: 400 }
    );
  }

  const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)},${forecastDays}`;
  const now = Date.now();
  const cached = forecastCache.get(cacheKey);
  if (!bypassCache && cached && now - cached.cachedAt < CACHE_TTL_MS) {
    return Response.json({
      ...cached.bundle,
      location: {
        ...cached.bundle.location,
        region_label: regionLabel ?? cached.bundle.location.region_label,
      },
      cached: true,
    });
  }

  const upstreamUrl = new URL(OPEN_METEO_URL);
  upstreamUrl.searchParams.set("latitude", String(lat));
  upstreamUrl.searchParams.set("longitude", String(lon));
  upstreamUrl.searchParams.set("hourly", HOURLY_VARS.join(","));
  upstreamUrl.searchParams.set("forecast_days", String(forecastDays));
  upstreamUrl.searchParams.set("timezone", "auto");

  let upstreamResponse: Response;
  try {
    upstreamResponse = await fetch(upstreamUrl.toString(), {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
      headers: { Accept: "application/json" },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to reach Open-Meteo.";
    return Response.json(
      {
        error: `Unable to fetch live weather from Open-Meteo: ${message}`,
        code: "WEATHER_NETWORK_ERROR",
      },
      { status: 502 }
    );
  }

  if (!upstreamResponse.ok) {
    return Response.json(
      {
        error: `Open-Meteo returned HTTP ${upstreamResponse.status}.`,
        code: "WEATHER_UPSTREAM_STATUS",
      },
      { status: 502 }
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await upstreamResponse.json()) as Record<string, unknown>;
  } catch {
    return Response.json(
      {
        error: "Open-Meteo returned malformed JSON.",
        code: "WEATHER_INVALID_JSON",
      },
      { status: 502 }
    );
  }

  if (payload.error) {
    return Response.json(
      {
        error: String(payload.reason ?? "Open-Meteo rejected request."),
        code: "WEATHER_API_REJECTED",
      },
      { status: 502 }
    );
  }

  const hourly = payload.hourly as Record<string, unknown> | undefined;
  const times = hourly?.time;
  const temps = hourly?.temperature_2m;
  const humidities = hourly?.relative_humidity_2m;

  if (
    !hourly ||
    !Array.isArray(times) ||
    times.length === 0 ||
    !Array.isArray(temps) ||
    !Array.isArray(humidities) ||
    temps.length !== times.length ||
    humidities.length !== times.length
  ) {
    return Response.json(
      {
        error:
          "Open-Meteo payload lacked aligned time, temperature_2m, or relative_humidity_2m series.",
        code: "WEATHER_CORE_SERIES_INVALID",
      },
      { status: 502 }
    );
  }

  const offsetSeconds =
    typeof payload.utc_offset_seconds === "number"
      ? payload.utc_offset_seconds
      : 0;
  const timezoneName =
    typeof payload.timezone === "string" && payload.timezone.length > 0
      ? payload.timezone
      : "UTC";

  const missingVariables: string[] = [];
  for (const varName of OPTIONAL_VARS) {
    const arr = hourly[varName];
    if (
      !Array.isArray(arr) ||
      arr.length !== times.length ||
      arr.every((v) => v === null || v === undefined)
    ) {
      missingVariables.push(varName);
    }
  }

  const readings: OutdoorEnvironmentalReadingContract[] = [];
  let hasRowGaps = false;

  for (let i = 0; i < times.length; i++) {
    const rawTemp = temps[i];
    const rawRh = humidities[i];
    if (rawTemp === null || rawTemp === undefined || rawRh === null || rawRh === undefined) {
      hasRowGaps = true;
      continue;
    }

    const tempVal = Number(rawTemp);
    const rhVal = Number(rawRh);
    if (!isValidOutdoorTempC(tempVal) || !isValidHumidity(rhVal)) {
      return Response.json(
        {
          error: `Out-of-range weather value returned by Open-Meteo at index ${i}.`,
          code: "WEATHER_READING_INVALID",
        },
        { status: 502 }
      );
    }

    const dewVal = getOptionalNumber(hourly.dew_point_2m, i);
    const windVal = getOptionalNumber(hourly.wind_speed_10m, i);
    const cloudVal = getOptionalNumber(hourly.cloud_cover, i);
    const precipVal = getOptionalNumber(hourly.precipitation, i);
    const soilVal = getOptionalNumber(hourly.soil_temperature_0cm, i);

    if (
      dewVal === null ||
      windVal === null ||
      cloudVal === null ||
      precipVal === null ||
      soilVal === null
    ) {
      hasRowGaps = true;
    }

    const rowQuality: DataQualityLevel =
      missingVariables.length > 0 || hasRowGaps ? "partial" : "good";

    readings.push({
      timestamp: normalizeOpenMeteoTimestamp(String(times[i]), offsetSeconds),
      temperature_2m_c: tempVal,
      relative_humidity_2m: rhVal,
      dew_point_2m_c: dewVal,
      wind_speed_10m_kmh: windVal,
      cloud_cover_pct: cloudVal,
      precipitation_mm: precipVal,
      soil_temperature_0cm_c: soilVal,
      crop_surface_temperature_c: null,
      source: "open_meteo_forecast",
      data_quality: rowQuality,
    });
  }

  if (readings.length === 0) {
    return Response.json(
      {
        error: "Open-Meteo returned no valid hourly temperature/humidity entries.",
        code: "WEATHER_EMPTY_SERIES",
      },
      { status: 502 }
    );
  }

  const bundleQuality: DataQualityLevel =
    missingVariables.length > 0 || hasRowGaps ? "partial" : "good";

  const bundle: WeatherForecastBundleContract = {
    location: {
      latitude: lat,
      longitude: lon,
      elevation_m:
        typeof payload.elevation === "number" ? payload.elevation : null,
      region_label: regionLabel,
    },
    timezone: timezoneName,
    utc_offset_seconds: offsetSeconds,
    fetched_at: new Date().toISOString(),
    source: "open_meteo_forecast",
    data_quality: bundleQuality,
    missing_variables: missingVariables,
    cached: false,
    hourly_readings: readings,
  };

  forecastCache.set(cacheKey, { cachedAt: now, bundle });
  return Response.json(bundle);
}
