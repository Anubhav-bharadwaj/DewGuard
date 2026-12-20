import { runPythonModule } from "@/lib/python-runner";

interface ChatMessageInput {
  role: "user" | "assistant";
  content: string;
}

interface ClientContextInput {
  operatorName?: string;
  temperatureUnit?: "C" | "F";
  preferredLocationName?: string;
  latitude?: number;
  longitude?: number;
}

interface LiveTelemetrySnapshot {
  hasLiveWeather: boolean;
  locationLabel: string;
  timezone: string | null;
  tempC: number | null;
  humidityPct: number | null;
  dewPointC: number | null;
  windKmh: number | null;
  cloudPct: number | null;
  overnightMinC: number | null;
  profilesCount: number;
  profileNames: string[];
  alertsCount: number;
  recentAlerts: Array<{
    title: string;
    severity: string;
    module: string;
    locationName: string;
    action: string;
  }>;
  recentRisks: Array<{
    profileId: string;
    riskType: string;
    score: number;
    level: string;
    module: string;
  }>;
}

interface WeatherReadingLike {
  timestamp?: string;
  temperature_2m_c?: number;
  relative_humidity_2m?: number;
  dew_point_2m_c?: number | null;
  wind_speed_10m_kmh?: number | null;
  cloud_cover_pct?: number | null;
}

interface WeatherPayloadLike {
  location?: { region_label?: string | null };
  timezone?: string;
  hourly_readings?: WeatherReadingLike[];
}

interface ProfileEnvelopeLike {
  profile_type?: string;
  profile?: {
    profile_id?: string;
    name?: string;
    property_name?: string;
    crop?: string;
    growth_stage?: string;
    location?: {
      latitude?: number;
      longitude?: number;
      region_label?: string | null;
    };
  };
}

interface AlertLike {
  title?: string;
  severity?: string;
  module?: string;
  location_name?: string;
  recommended_action?: string;
}

interface RiskHistoryLike {
  profile_id?: string;
  risk_type?: string;
  score?: number;
  level?: string;
  module?: string;
}

function getBackendBaseUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_DEWGUARD_API_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, "");
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 9000
): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function pickCurrentReadingIndex(readings: WeatherReadingLike[]): number {
  if (readings.length === 0) return 0;
  const nowMs = Date.now();
  let bestIdx = 0;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (let i = 0; i < readings.length; i += 1) {
    const ts = readings[i]?.timestamp;
    if (!ts) continue;
    const diff = Math.abs(Date.parse(ts) - nowMs);
    if (Number.isFinite(diff) && diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

async function gatherLiveSnapshot(
  clientCtx?: ClientContextInput
): Promise<LiveTelemetrySnapshot> {
  const baseUrl = getBackendBaseUrl();
  let lat =
    typeof clientCtx?.latitude === "number" && Number.isFinite(clientCtx.latitude)
      ? clientCtx.latitude
      : 26.8467;
  let lon =
    typeof clientCtx?.longitude === "number" && Number.isFinite(clientCtx.longitude)
      ? clientCtx.longitude
      : 80.9462;
  let locationLabel = clientCtx?.preferredLocationName || "Lucknow Basin";

  let profiles: ProfileEnvelopeLike[] = [];
  let alerts: AlertLike[] = [];
  let risks: RiskHistoryLike[] = [];
  let weather: WeatherPayloadLike | null = null;

  if (baseUrl) {
    const [profilesRes, alertsRes, historyRes] = await Promise.all([
      fetchJsonWithTimeout<{ profiles?: ProfileEnvelopeLike[] }>(
        `${baseUrl}/profiles`
      ),
      fetchJsonWithTimeout<{ alerts?: AlertLike[] }>(
        `${baseUrl}/alerts?limit=8`
      ),
      fetchJsonWithTimeout<{ records?: RiskHistoryLike[] }>(
        `${baseUrl}/risk-history?limit=10`
      ),
    ]);

    profiles = profilesRes?.profiles ?? [];
    alerts = alertsRes?.alerts ?? [];
    risks = historyRes?.records ?? [];

    const firstFarm = profiles.find((p) => p.profile_type === "farm")?.profile;
    if (
      typeof clientCtx?.latitude !== "number" &&
      typeof firstFarm?.location?.latitude === "number" &&
      typeof firstFarm?.location?.longitude === "number"
    ) {
      lat = firstFarm.location.latitude;
      lon = firstFarm.location.longitude;
      locationLabel =
        firstFarm.location.region_label || firstFarm.name || locationLabel;
    }

    weather = await fetchJsonWithTimeout<WeatherPayloadLike>(
      `${baseUrl}/weather?lat=${lat}&lon=${lon}&days=2`
    );
  } else {
    try {
      const [profilesRes, alertsRes, historyRes, weatherRes] =
        await Promise.all([
          runPythonModule<{ profiles?: ProfileEnvelopeLike[] }>(
            "backend.api.cli_bridge",
            { action: "list_profiles" }
          ),
          runPythonModule<{ alerts?: AlertLike[] }>("backend.api.cli_bridge", {
            action: "list_alerts",
            limit: 8,
          }),
          runPythonModule<{ records?: RiskHistoryLike[] }>(
            "backend.api.cli_bridge",
            { action: "list_risk_history", limit: 10 }
          ),
          runPythonModule<WeatherPayloadLike>("backend.api.cli_bridge", {
            action: "weather",
            latitude: lat,
            longitude: lon,
            region_label: locationLabel,
            forecast_days: 2,
          }),
        ]);
      profiles = profilesRes?.profiles ?? [];
      alerts = alertsRes?.alerts ?? [];
      risks = historyRes?.records ?? [];
      weather = weatherRes;
    } catch {
      // Gracefully continue with empty snapshot if local bridge is unavailable
    }
  }

  const readings = weather?.hourly_readings ?? [];
  const idx = pickCurrentReadingIndex(readings);
  const current = readings[idx];
  const next24 = readings.slice(idx, idx + 24);
  const temps = next24
    .map((r) => r.temperature_2m_c)
    .filter((v): v is number => typeof v === "number");

  return {
    hasLiveWeather: Boolean(current && typeof current.temperature_2m_c === "number"),
    locationLabel:
      weather?.location?.region_label || locationLabel,
    timezone: weather?.timezone ?? null,
    tempC: typeof current?.temperature_2m_c === "number" ? current.temperature_2m_c : null,
    humidityPct:
      typeof current?.relative_humidity_2m === "number"
        ? current.relative_humidity_2m
        : null,
    dewPointC:
      typeof current?.dew_point_2m_c === "number" ? current.dew_point_2m_c : null,
    windKmh:
      typeof current?.wind_speed_10m_kmh === "number"
        ? current.wind_speed_10m_kmh
        : null,
    cloudPct:
      typeof current?.cloud_cover_pct === "number"
        ? current.cloud_cover_pct
        : null,
    overnightMinC: temps.length > 0 ? Math.min(...temps) : null,
    profilesCount: profiles.length,
    profileNames: profiles
      .map((p) => p.profile?.name || p.profile?.property_name || p.profile?.profile_id)
      .filter((v): v is string => Boolean(v)),
    alertsCount: alerts.length,
    recentAlerts: alerts.slice(0, 5).map((a) => ({
      title: a.title || "Environmental Alert",
      severity: a.severity || "moderate",
      module: a.module || "crop",
      locationName: a.location_name || "Saved Location",
      action: a.recommended_action || "Inspect site conditions.",
    })),
    recentRisks: risks.slice(0, 6).map((r) => ({
      profileId: r.profile_id || "unknown",
      riskType: r.risk_type || "risk",
      score: typeof r.score === "number" ? r.score : 0,
      level: r.level || "moderate",
      module: r.module || "crop",
    })),
  };
}

function buildSystemPrompt(
  snapshot: LiveTelemetrySnapshot,
  clientCtx?: ClientContextInput
): string {
  const operator = clientCtx?.operatorName?.trim() || "Operator";
  const unit = clientCtx?.temperatureUnit === "F" ? "°F" : "°C";

  return [
    "You are DewBot, the friendly, concise environmental risk assistant inside DewGuard.",
    "Capabilities: (1) General environmental Q&A (dew point, RH, condensation, frost physics), (2) Crop Guard explanations, (3) Indoor Guard explanations, (4) Live DewGuard readings lookup, (5) Personalized recommendations.",
    "Style guidelines:",
    "- Keep replies crisp, scannable, and easy to read aloud (short intro sentence + newline-separated bullet points; never cram multiple bullets onto a single line).",
    "- Put each bullet on its own line starting with '- ', and separate sections with a blank line.",
    "- Do not add meta footnotes like 'All values are from the live snapshot'; only mention missing metrics if a needed metric is actually null.",
    `- Address the user naturally (${operator}) and respect preferred display unit (${unit}, converting from °C when ${unit} is °F if helpful).`,
    "Scientific honesty rules (strict):",
    "- Distinguish 2m shelter air temperature from actual crop-leaf surface temperature.",
    "- High indoor RH / moisture duration indicates mould-conducive conditions, NEVER claim confirmed biological mould growth.",
    "- 0-100 risk scores are rule-based indicators for decision support, not calibrated probabilities.",
    "- Only cite live numbers present in DEWGUARD_LIVE_SNAPSHOT below; if a metric is null/missing, say it is unavailable.",
    "",
    "DEWGUARD_LIVE_SNAPSHOT (JSON):",
    JSON.stringify(snapshot),
  ].join("\n");
}

function buildFallbackReply(
  question: string,
  snapshot: LiveTelemetrySnapshot,
  unit: "C" | "F"
): string {
  const fmt = (c: number | null) => {
    if (c === null) return "unavailable";
    if (unit === "F") return `${((c * 9) / 5 + 32).toFixed(1)}°F`;
    return `${c.toFixed(1)}°C`;
  };

  const q = question.toLowerCase();
  if (q.includes("alert") || q.includes("reading") || q.includes("live") || q.includes("current")) {
    const weatherPart = snapshot.hasLiveWeather
      ? `Current live Open-Meteo conditions for ${snapshot.locationLabel}: air ${fmt(
          snapshot.tempC
        )}, humidity ${snapshot.humidityPct?.toFixed(0) ?? "N/A"}%, dew point ${fmt(
          snapshot.dewPointC
        )}, overnight min ${fmt(snapshot.overnightMinC)}.`
      : "Live weather telemetry is currently unavailable from the backend.";
    const alertPart =
      snapshot.recentAlerts.length > 0
        ? ` Latest alert: ${snapshot.recentAlerts[0].title} (${snapshot.recentAlerts[0].severity}) — ${snapshot.recentAlerts[0].action}`
        : " There are currently no active persisted alerts.";
    return `${weatherPart}${alertPart}`;
  }

  if (q.includes("indoor") || q.includes("mould") || q.includes("mold") || q.includes("condens")) {
    return `Indoor Guard compares estimated dew point (using temperature and relative humidity) against cold window or wall surfaces. When a surface cools to or below the indoor dew point, condensation forms; sustained humidity above 70% RH flags mould-conducive conditions (not biological mould itself). Open trickle vents or run extractor fans to increase air exchange.`;
  }

  if (q.includes("crop") || q.includes("frost") || q.includes("dew")) {
    return `Crop Guard evaluates dew-point spread (air temp minus dew point), wind speed, and clear-sky radiative cooling overnight. Remember that 2m shelter air temperature can be warmer than exposed leaves—if dew likelihood is high overnight, delay early foliar sprays until canopy moisture dries.`;
  }

  return `I'm DewBot! Ask me about dew point, frost or condensation risk, your live weather (${fmt(
    snapshot.tempC
  )}, ${snapshot.humidityPct?.toFixed(0) ?? "N/A"}% RH at ${
    snapshot.locationLabel
  }), or personalized actions for your ${snapshot.profilesCount} saved profile(s).`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawLat = searchParams.get("lat");
  const rawLon = searchParams.get("lon");
  const label = searchParams.get("label") || undefined;

  const lat = rawLat !== null ? Number(rawLat) : undefined;
  const lon = rawLon !== null ? Number(rawLon) : undefined;

  const snapshot = await gatherLiveSnapshot({
    latitude: Number.isFinite(lat) ? lat : undefined,
    longitude: Number.isFinite(lon) ? lon : undefined,
    preferredLocationName: label,
  });

  return Response.json({
    ok: true,
    groqConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
    model: process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b",
    snapshot,
  });
}

export async function POST(request: Request) {
  let body: {
    messages?: ChatMessageInput[];
    context?: ClientContextInput;
  };
  try {
    body = (await request.json()) as {
      messages?: ChatMessageInput[];
      context?: ClientContextInput;
    };
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const cleanMessages = rawMessages
    .filter(
      (m): m is ChatMessageInput =>
        Boolean(m) &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .slice(-12);

  if (cleanMessages.length === 0) {
    return Response.json(
      { error: "At least one message is required.", code: "EMPTY_MESSAGES" },
      { status: 400 }
    );
  }

  const lastUserMessage =
    [...cleanMessages].reverse().find((m) => m.role === "user")?.content ?? "";

  const snapshot = await gatherLiveSnapshot(body.context);
  const unit = body.context?.temperatureUnit === "F" ? "F" : "C";
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const configuredModel =
    process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
  const candidateModels = Array.from(
    new Set([configuredModel, "openai/gpt-oss-120b", "openai/gpt-oss-20b"])
  );

  if (!groqKey) {
    return Response.json({
      reply: buildFallbackReply(lastUserMessage, snapshot, unit),
      mode: "fallback",
      model: "dewguard-rules",
      snapshot,
    });
  }

  for (const model of candidateModels) {
    try {
      const groqRes = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${groqKey}`,
            "Content-Type": "application/json",
            "User-Agent": "DewGuard/1.0",
          },
          body: JSON.stringify({
            model,
            temperature: 0.35,
            max_tokens: 1024,
            messages: [
              {
                role: "system",
                content: buildSystemPrompt(snapshot, body.context),
              },
              ...cleanMessages,
            ],
          }),
          signal: AbortSignal.timeout(15000),
        }
      );

      if (!groqRes.ok) {
        continue;
      }

      const groqJson = (await groqRes.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const reply = groqJson.choices?.[0]?.message?.content?.trim();
      if (!reply) {
        continue;
      }

      return Response.json({
        reply,
        mode: "groq",
        model,
        snapshot,
      });
    } catch {
      // Try next candidate model or fallback
    }
  }

  return Response.json({
    reply: buildFallbackReply(lastUserMessage, snapshot, unit),
    mode: "fallback",
    model: "dewguard-rules",
    snapshot,
  });
}
