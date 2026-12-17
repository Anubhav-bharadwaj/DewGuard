import type {
  AlertRecordContract,
  AlertsResponseContract,
  AlertSubscriptionRecordContract,
  BackendHealthContract,
  ContractRoomType,
  CropRiskBundleResultContract,
  FarmProfileContract,
  IndoorEnvironmentalReadingContract,
  IndoorPropertyProfileContract,
  IndoorRiskBundleResultContract,
  OutdoorEnvironmentalReadingContract,
  ProfilesListResponseContract,
  RiskHistoryResponseContract,
  StoredProfileEnvelopeContract,
  WeatherForecastBundleContract,
} from "@/types";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: string };

export interface FetchWeatherParams {
  latitude: number;
  longitude: number;
  regionLabel?: string;
  forecastDays?: number;
  refresh?: boolean;
}

export function getConfiguredBackendBaseUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_DEWGUARD_API_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, "");
}

function resolveEndpointUrl(path: string): string {
  const externalBase = getConfiguredBackendBaseUrl();
  if (externalBase) {
    return `${externalBase}${path}`;
  }
  return new URL(`/api${path}`, window.location.origin).toString();
}

function extractApiError(body: unknown, status: number): { error: string; code?: string } {
  if (typeof body === "object" && body !== null) {
    const obj = body as Record<string, unknown>;
    if (typeof obj.error === "string") {
      return {
        error: obj.error,
        code: typeof obj.code === "string" ? obj.code : undefined,
      };
    }
    if (typeof obj.error === "object" && obj.error !== null) {
      const nested = obj.error as Record<string, unknown>;
      return {
        error:
          typeof nested.message === "string"
            ? nested.message
            : `Backend error (HTTP ${status}).`,
        code: typeof nested.code === "string" ? nested.code : undefined,
      };
    }
  }
  return { error: `Request failed with HTTP ${status}.` };
}

function isObject(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null;
}

function isValidWeatherBundle(val: unknown): val is WeatherForecastBundleContract {
  return (
    isObject(val) &&
    isObject(val.location) &&
    typeof val.timezone === "string" &&
    typeof val.fetched_at === "string" &&
    typeof val.source === "string" &&
    typeof val.data_quality === "string" &&
    Array.isArray(val.hourly_readings) &&
    val.hourly_readings.length > 0
  );
}

function isValidCropRiskBundle(val: unknown): val is CropRiskBundleResultContract {
  return (
    isObject(val) &&
    isObject(val.assessment) &&
    isObject(val.assessment.dew_likelihood) &&
    isObject(val.assessment.frost_condition) &&
    isObject(val.assessment.crop_vulnerability) &&
    Array.isArray(val.hourly_timeline)
  );
}

function isValidIndoorRiskBundle(val: unknown): val is IndoorRiskBundleResultContract {
  return (
    isObject(val) &&
    isObject(val.assessment) &&
    isObject(val.assessment.condensation_risk) &&
    isObject(val.assessment.mould_conducive_conditions) &&
    typeof val.estimated_dew_point_c === "number"
  );
}

async function requestJson<T>(
  path: string,
  init: RequestInit,
  validator?: (val: unknown) => val is T
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(resolveEndpointUrl(path), {
      ...init,
      cache: "no-store",
    });

    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return {
        ok: false,
        error: `Backend returned non-JSON response (HTTP ${res.status}).`,
        code: "INVALID_JSON_RESPONSE",
      };
    }

    if (!res.ok) {
      const parsedErr = extractApiError(body, res.status);
      return { ok: false, error: parsedErr.error, code: parsedErr.code };
    }

    if (validator && !validator(body)) {
      return {
        ok: false,
        error: "Backend response failed contract shape validation.",
        code: "RESPONSE_CONTRACT_MISMATCH",
      };
    }

    return { ok: true, data: body as T };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Network error contacting DewGuard API.";
    return { ok: false, error: message, code: "CLIENT_FETCH_ERROR" };
  }
}

export async function fetchBackendHealth(): Promise<ApiResult<BackendHealthContract>> {
  return requestJson<BackendHealthContract>(
    "/health",
    { method: "GET" },
    (v): v is BackendHealthContract => isObject(v) && typeof v.status === "string"
  );
}

export async function fetchLiveWeatherForecast(
  params: FetchWeatherParams
): Promise<ApiResult<WeatherForecastBundleContract>> {
  const search = new URLSearchParams({
    lat: String(params.latitude),
    lon: String(params.longitude),
  });
  if (params.regionLabel) search.set("label", params.regionLabel);
  if (params.forecastDays) search.set("days", String(params.forecastDays));
  if (params.refresh) search.set("refresh", "1");

  return requestJson<WeatherForecastBundleContract>(
    `/weather?${search.toString()}`,
    { method: "GET" },
    isValidWeatherBundle
  );
}

export async function evaluateCropRiskEngine(params: {
  profile: FarmProfileContract;
  readings: OutdoorEnvironmentalReadingContract[];
  spot_index: number;
}): Promise<ApiResult<CropRiskBundleResultContract>> {
  return requestJson<CropRiskBundleResultContract>(
    "/crop-risk",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    },
    isValidCropRiskBundle
  );
}

export async function evaluateIndoorRiskEngine(params: {
  profile_id: string;
  room_id: string;
  room_type: ContractRoomType;
  location_label?: string;
  history: IndoorEnvironmentalReadingContract[];
}): Promise<ApiResult<IndoorRiskBundleResultContract>> {
  return requestJson<IndoorRiskBundleResultContract>(
    "/indoor-risk",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    },
    isValidIndoorRiskBundle
  );
}

export async function fetchStoredProfiles(): Promise<
  ApiResult<ProfilesListResponseContract>
> {
  return requestJson<ProfilesListResponseContract>(
    "/profiles",
    { method: "GET" },
    (v): v is ProfilesListResponseContract =>
      isObject(v) && Array.isArray(v.profiles)
  );
}

export async function saveStoredProfile(
  profile: FarmProfileContract | IndoorPropertyProfileContract
): Promise<ApiResult<StoredProfileEnvelopeContract>> {
  return requestJson<StoredProfileEnvelopeContract>(
    "/profiles",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    },
    (v): v is StoredProfileEnvelopeContract =>
      isObject(v) && typeof v.profile_type === "string" && isObject(v.profile)
  );
}

export async function fetchRiskHistory(
  profileId?: string
): Promise<ApiResult<RiskHistoryResponseContract>> {
  const path = profileId
    ? `/risk-history/${encodeURIComponent(profileId)}`
    : "/risk-history";
  return requestJson<RiskHistoryResponseContract>(
    path,
    { method: "GET" },
    (v): v is RiskHistoryResponseContract =>
      isObject(v) && Array.isArray(v.records)
  );
}

export async function fetchProfileAlerts(
  profileId?: string
): Promise<ApiResult<AlertsResponseContract>> {
  const path = profileId
    ? `/alerts/${encodeURIComponent(profileId)}`
    : "/alerts";
  return requestJson<AlertsResponseContract>(
    path,
    { method: "GET" },
    (v): v is AlertsResponseContract =>
      isObject(v) && Array.isArray(v.alerts)
  );
}

export async function acknowledgeAlert(
  alertId: string,
  acknowledged = true
): Promise<ApiResult<AlertRecordContract>> {
  return requestJson<AlertRecordContract>(
    "/alerts/acknowledge",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alert_id: alertId, acknowledged }),
    },
    (v): v is AlertRecordContract =>
      isObject(v) && typeof v.alert_id === "string"
  );
}

export async function fetchSubscriptionState(): Promise<
  ApiResult<AlertSubscriptionRecordContract>
> {
  return requestJson<AlertSubscriptionRecordContract>(
    "/subscriptions",
    { method: "GET" },
    (v): v is AlertSubscriptionRecordContract =>
      isObject(v) && typeof v.status === "string"
  );
}

export async function updateSubscriptionState(params: {
  action: "subscribe" | "confirm" | "unsubscribe";
  email?: string;
  indoor_rh_threshold_pct?: number;
}): Promise<ApiResult<AlertSubscriptionRecordContract>> {
  return requestJson<AlertSubscriptionRecordContract>(
    "/subscriptions",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    },
    (v): v is AlertSubscriptionRecordContract =>
      isObject(v) && typeof v.status === "string"
  );
}
