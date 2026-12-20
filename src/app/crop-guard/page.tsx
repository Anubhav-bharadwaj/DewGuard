"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  Thermometer,
  Droplets,
  CloudRain,
  Wind,
  RefreshCw,
  LocateFixed,
  AlertTriangle,
  Radio,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { CropProfileHeader } from "@/components/crop/CropProfileHeader";
import { CropRiskExplanation } from "@/components/crop/CropRiskExplanation";
import { CropRiskTimeline } from "@/components/crop/CropRiskTimeline";
import { CropVulnerabilityPanel } from "@/components/crop/CropVulnerabilityPanel";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { RiskGauge } from "@/components/dashboard/RiskGauge";
import { DataQualityCard } from "@/components/dashboard/DataQualityCard";
import { EnvironmentalChart } from "@/components/charts/EnvironmentalChart";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DashboardSkeleton,
  ErrorState,
} from "@/components/ui/state-feedback";
import { MOCK_CROP_PROFILES } from "@/data/mockCropData";
import { OVERVIEW_LOCATIONS } from "@/data/mockAlertsData";
import { usePreferences } from "@/hooks/usePreferences";
import {
  evaluateCropRiskEngine,
  fetchLiveWeatherForecast,
  fetchStoredProfiles,
} from "@/lib/api";
import {
  customPreferenceToCropProfile,
  farmContractToCropProfile,
} from "@/lib/locations";
import { CUSTOM_LOCATION_ID } from "@/lib/geocoding";
import { LocationLookupWidget } from "@/components/shared/LocationLookupWidget";
import { formatTemperature, formatTemperatureDelta } from "@/lib/formatters";
import {
  formatHourLabel,
  mapCropTypeToContract,
  mapStageToContract,
  selectCurrentForecastIndex,
  toUiConfidence,
  toUiRiskLevel,
} from "@/lib/risk-mappers";
import { isValidLatitude, isValidLongitude } from "@/lib/validation";
import type {
  CropProfile,
  CropRiskBundleResultContract,
  FarmProfileContract,
  HourlyEnvironmentalPoint,
  RiskIndicator,
  WeatherForecastBundleContract,
} from "@/types";
import { cn } from "@/lib/utils";

function CropGuardPageContent() {
  const searchParams = useSearchParams();
  const farmIdParam = searchParams.get("farmId");
  const { preferences } = usePreferences();
  const [overrideId, setOverrideId] = useState<string | null>(null);
  const [savedFarms, setSavedFarms] = useState<FarmProfileContract[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchStoredProfiles().then((res) => {
      if (cancelled || !res.ok) return;
      setSavedFarms(
        res.data.profiles
          .filter((env) => env.profile_type === "farm")
          .map((env) => env.profile as FarmProfileContract)
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const allPlotProfiles: CropProfile[] = [
    ...(preferences.customLocation
      ? [customPreferenceToCropProfile(preferences.customLocation)]
      : []),
    ...savedFarms.map(farmContractToCropProfile),
    ...MOCK_CROP_PROFILES,
  ];

  const resolveDefaultProfileId = (): string => {
    if (farmIdParam && allPlotProfiles.some((p) => p.id === farmIdParam)) {
      return farmIdParam;
    }
    const prefLocId = preferences.preferredLocationId;
    if (prefLocId === CUSTOM_LOCATION_ID && preferences.customLocation) {
      return CUSTOM_LOCATION_ID;
    }
    if (allPlotProfiles.some((p) => p.id === prefLocId)) {
      return prefLocId;
    }
    const matchedOverview = OVERVIEW_LOCATIONS.find((l) => l.id === prefLocId);
    if (matchedOverview) {
      return matchedOverview.cropProfileId;
    }
    return allPlotProfiles[0].id;
  };

  const selectedId = overrideId ?? resolveDefaultProfileId();
  const profile =
    allPlotProfiles.find((p) => p.id === selectedId) ?? allPlotProfiles[0];

  const [customCoords, setCustomCoords] = useState<{
    lat: number;
    lon: number;
    label: string;
  } | null>(null);

  const [latInputOverride, setLatInputOverride] = useState<string | null>(null);
  const [lonInputOverride, setLonInputOverride] = useState<string | null>(null);
  const latInput = latInputOverride ?? String(profile.latitude);
  const lonInput = lonInputOverride ?? String(profile.longitude);
  const [coordError, setCoordError] = useState<string | null>(null);

  const [liveBundle, setLiveBundle] =
    useState<WeatherForecastBundleContract | null>(null);
  const [engineBundle, setEngineBundle] =
    useState<CropRiskBundleResultContract | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  const activeLat = customCoords ? customCoords.lat : profile.latitude;
  const activeLon = customCoords ? customCoords.lon : profile.longitude;
  const activeLabel = customCoords ? customCoords.label : profile.name;
  const requestKey = `${profile.id}:${activeLat.toFixed(4)},${activeLon.toFixed(
    4
  )},${refreshNonce}`;

  const loadingLive = loadedKey !== requestKey && liveError === null;

  const triggerRefresh = useCallback(() => {
    setLiveError(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function runPipeline() {
      const weatherRes = await fetchLiveWeatherForecast({
        latitude: activeLat,
        longitude: activeLon,
        regionLabel: activeLabel,
        forecastDays: 2,
        refresh: refreshNonce > 0,
      });

      if (cancelled) return;
      if (!weatherRes.ok) {
        setLiveBundle(null);
        setEngineBundle(null);
        setLiveError(weatherRes.error);
        setLoadedKey(requestKey);
        return;
      }

      const bundle = weatherRes.data;
      const currentIdx = selectCurrentForecastIndex(bundle.hourly_readings);
      const next24 = bundle.hourly_readings.slice(currentIdx, currentIdx + 24);
      const evalReadings = next24.length > 0 ? next24 : bundle.hourly_readings;

      const engineRes = await evaluateCropRiskEngine({
        profile: {
          profile_id: profile.id,
          name: activeLabel,
          location: {
            latitude: activeLat,
            longitude: activeLon,
            region_label: profile.region,
          },
          crop: mapCropTypeToContract(profile.cropType),
          growth_stage: mapStageToContract(profile.growthStage),
          farm_size_acres: profile.areaAcres,
        },
        readings: evalReadings,
        spot_index: 0,
      });

      if (cancelled) return;
      if (!engineRes.ok) {
        setLiveBundle(bundle);
        setEngineBundle(null);
        setLiveError(engineRes.error);
        setLoadedKey(requestKey);
        return;
      }

      setLiveBundle(bundle);
      setEngineBundle(engineRes.data);
      setLiveError(null);
      setLoadedKey(requestKey);
    }

    void runPipeline();

    return () => {
      cancelled = true;
    };
  }, [
    activeLat,
    activeLon,
    activeLabel,
    refreshNonce,
    requestKey,
    profile.id,
    profile.region,
    profile.cropType,
    profile.growthStage,
    profile.areaAcres,
  ]);

  const handleSelectProfile = (id: string) => {
    setOverrideId(id);
    setCustomCoords(null);
    setCoordError(null);
    setGeoStatus(null);
    setLiveError(null);
    setLatInputOverride(null);
    setLonInputOverride(null);
  };

  const handleApplyCoords = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLat = Number(latInput);
    const parsedLon = Number(lonInput);
    if (!isValidLatitude(parsedLat) || !isValidLongitude(parsedLon)) {
      setCoordError(
        "Enter valid coordinates (Latitude -90..90, Longitude -180..180)."
      );
      return;
    }
    setCoordError(null);
    setGeoStatus(null);
    setLiveError(null);
    setCustomCoords({
      lat: parsedLat,
      lon: parsedLon,
      label: `Custom Coordinates (${parsedLat.toFixed(2)}°, ${parsedLon.toFixed(
        2
      )}°)`,
    });
  };

  const handleUseBrowserLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus("Browser geolocation is unavailable in this environment.");
      return;
    }
    setGeoStatus("Requesting browser location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lon = Number(pos.coords.longitude.toFixed(4));
        setLatInputOverride(String(lat));
        setLonInputOverride(String(lon));
        setCoordError(null);
        setGeoStatus("Using your current browser coordinates.");
        setLiveError(null);
        setCustomCoords({
          lat,
          lon,
          label: `Your Location (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`,
        });
      },
      () => {
        setGeoStatus(
          "Location permission declined. Enter coordinates manually or choose a reference plot."
        );
      },
      { timeout: 8000 }
    );
  };

  const unit = preferences.temperatureUnit;

  const useLiveMetrics = liveBundle !== null && engineBundle !== null;
  const currentIdx = useLiveMetrics
    ? selectCurrentForecastIndex(liveBundle.hourly_readings)
    : 0;
  const currentLive = useLiveMetrics
    ? liveBundle.hourly_readings[currentIdx]
    : null;

  const next24Live = useLiveMetrics
    ? liveBundle.hourly_readings.slice(currentIdx, currentIdx + 24)
    : [];

  const displayTempC = currentLive
    ? currentLive.temperature_2m_c
    : profile.currentTempC;
  const displayHumidity = currentLive
    ? currentLive.relative_humidity_2m
    : profile.relativeHumidity;
  const displayDewPointC: number | null = currentLive
    ? (currentLive.dew_point_2m_c ?? null)
    : profile.dewPointC;
  const displayOvernightMinC = useLiveMetrics
    ? Math.min(...next24Live.map((r) => r.temperature_2m_c))
    : profile.overnightMinC;
  const displayWindKmh: number | null = currentLive
    ? (currentLive.wind_speed_10m_kmh ?? null)
    : profile.windKmh;
  const displayCloudPct: number | null = currentLive
    ? (currentLive.cloud_cover_pct ?? null)
    : profile.cloudCoverPct;
  const displaySoilTempC: number | null = currentLive
    ? (currentLive.soil_temperature_0cm_c ?? null)
    : profile.soilTempC;
  const displayPrecipMm: number | null = currentLive
    ? (currentLive.precipitation_mm ?? null)
    : 0;

  const spreadC =
    displayDewPointC !== null
      ? Number((displayTempC - displayDewPointC).toFixed(1))
      : null;

  const liveHourlyChartData: HourlyEnvironmentalPoint[] = useLiveMetrics
    ? next24Live.map((item, idx) => ({
        time: formatHourLabel(item.timestamp),
        temperatureC: item.temperature_2m_c,
        dewPointC: item.dew_point_2m_c ?? item.temperature_2m_c,
        humidity: item.relative_humidity_2m,
        dewScore: engineBundle.hourly_timeline[idx]?.dew_score,
        frostScore: engineBundle.hourly_timeline[idx]?.frost_score,
      }))
    : profile.hourlySeries;

  const activeDewRisk: RiskIndicator = useLiveMetrics
    ? {
        label: "Dew Likelihood",
        score: engineBundle.assessment.dew_likelihood.score,
        level: toUiRiskLevel(engineBundle.assessment.dew_likelihood.level),
        confidence: toUiConfidence(engineBundle.assessment.confidence),
        explanation: engineBundle.assessment.dew_likelihood.explanation,
      }
    : profile.dewRisk;

  const activeFrostRisk: RiskIndicator = useLiveMetrics
    ? {
        label: "Frost Condition",
        score: engineBundle.assessment.frost_condition.score,
        level: toUiRiskLevel(engineBundle.assessment.frost_condition.level),
        confidence: toUiConfidence(engineBundle.assessment.confidence),
        explanation: engineBundle.assessment.frost_condition.explanation,
      }
    : profile.frostRisk;

  const activeProfileView: CropProfile = useLiveMetrics
    ? {
        ...profile,
        name: activeLabel,
        soilTempC: displaySoilTempC,
        cropVulnerability: toUiRiskLevel(
          engineBundle.assessment.crop_vulnerability.level
        ),
        vulnerabilityNote: engineBundle.assessment.crop_vulnerability.notes,
        recommendations: engineBundle.assessment.recommendations.map(
          (r) => `${r.title}: ${r.action}`
        ),
        whyRiskFactors: [
          {
            factor: "Dew-Point Proximity",
            reading:
              spreadC !== null
                ? `${formatTemperatureDelta(spreadC, unit)} spread`
                : "Dew point N/A",
            impact: engineBundle.assessment.dew_likelihood.explanation,
            severity: toUiRiskLevel(
              engineBundle.assessment.dew_likelihood.level
            ),
          },
          {
            factor: "Overnight Thermal & Sky Context",
            reading: `${formatTemperature(displayTempC, unit)} · ${
              displayCloudPct !== null ? `${displayCloudPct.toFixed(0)}% cloud` : "Cloud N/A"
            }`,
            impact: engineBundle.assessment.frost_condition.explanation,
            severity: toUiRiskLevel(
              engineBundle.assessment.frost_condition.level
            ),
          },
          {
            factor: "Crop Stage Sensitivity",
            reading: `${profile.cropType} · ${profile.growthStage}`,
            impact: engineBundle.assessment.crop_vulnerability.notes,
            severity: toUiRiskLevel(
              engineBundle.assessment.crop_vulnerability.level
            ),
          },
        ],
      }
    : profile;

  const activeDataSourceLabel = useLiveMetrics
    ? `Open-Meteo + Python Risk Engine (${liveBundle.timezone})`
    : profile.dataSourceLabel;
  const activeTimestampLabel =
    useLiveMetrics && currentLive
      ? `Hour: ${currentLive.timestamp} · Fetched ${liveBundle.fetched_at.slice(
          11,
          19
        )} UTC`
      : profile.lastUpdated;

  return (
    <AppShell>
      <div className="space-y-6">
        <CropProfileHeader
          profiles={allPlotProfiles}
          selectedProfile={{
            ...activeProfileView,
            dataSourceLabel: activeDataSourceLabel,
            lastUpdated: activeTimestampLabel,
            coordinatesLabel: `${activeLat.toFixed(4)}°, ${activeLon.toFixed(
              4
            )}°`,
          }}
          onSelectProfile={handleSelectProfile}
        />

        {/* Weather Feed Controls & Custom Coordinates */}
        <Card>
          <CardContent className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="dew">
                  <Radio className="h-3 w-3" aria-hidden="true" />
                  Live Open-Meteo + Python Engine
                </Badge>

                {useLiveMetrics && (
                  <Badge variant="primary">
                    {liveBundle.cached ? "Live · Cached (10m)" : "Live · Fresh"}
                  </Badge>
                )}
                {useLiveMetrics && liveBundle.missing_variables.length > 0 && (
                  <Badge variant="amber">
                    Partial: missing {liveBundle.missing_variables.join(", ")}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleUseBrowserLocation}
                >
                  <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                  Use My Location
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={loadingLive}
                  onClick={() => triggerRefresh()}
                >
                  <RefreshCw
                    className={cn(
                      "h-3.5 w-3.5",
                      loadingLive && "animate-spin"
                    )}
                    aria-hidden="true"
                  />
                  Refresh Forecast
                </Button>
              </div>
            </div>

            {/* City Search & Coordinate Override */}
            <div className="pt-2 border-t border-[#EEF2EE] space-y-3">
              <LocationLookupWidget
                placeholder="Search any city or town to check crop weather..."
                onSelectCoordinates={(coords) => {
                  setLatInputOverride(String(coords.latitude));
                  setLonInputOverride(String(coords.longitude));
                  setCoordError(null);
                  setGeoStatus(`Selected ${coords.label}`);
                  setLiveError(null);
                  setCustomCoords({
                    lat: coords.latitude,
                    lon: coords.longitude,
                    label: coords.label,
                  });
                }}
              />

              <form
                onSubmit={handleApplyCoords}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <div className="space-y-1">
                  <label
                    htmlFor="crop-lat"
                    className="block text-[11px] font-medium text-[#53635A]"
                  >
                    Query Latitude (°)
                  </label>
                  <input
                    id="crop-lat"
                    type="number"
                    step="0.0001"
                    value={latInput}
                    onChange={(e) => setLatInputOverride(e.target.value)}
                    className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-xs font-mono text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="crop-lon"
                    className="block text-[11px] font-medium text-[#53635A]"
                  >
                    Query Longitude (°)
                  </label>
                  <input
                    id="crop-lon"
                    type="number"
                    step="0.0001"
                    value={lonInput}
                    onChange={(e) => setLonInputOverride(e.target.value)}
                    className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-xs font-mono text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                  />
                </div>
                <Button type="submit" variant="outline" size="sm" className="h-9">
                  Fetch Forecast for Coordinates
                </Button>
              </form>
            </div>

            {coordError && (
              <p className="text-xs font-medium text-[#9B1C1C]">{coordError}</p>
            )}
            {geoStatus && (
              <p className="text-xs text-[#53635A]">{geoStatus}</p>
            )}
          </CardContent>
        </Card>

        {loadingLive && <DashboardSkeleton rows={2} />}

        {!loadingLive && liveError && (
          <ErrorState
            title="Live Forecast or Crop Risk Evaluation Unavailable"
            description={`${liveError} DewGuard does not silently substitute mock values when a live request fails.`}
            onRetry={() => triggerRefresh()}
          />
        )}

        {useLiveMetrics && !loadingLive && (
          <>
            {useLiveMetrics && liveBundle.missing_variables.length > 0 && (
              <div className="rounded-2xl border border-[#F4B942]/60 bg-[#FEF8E8] px-4 py-3 flex items-start gap-2.5 text-xs text-[#7A5200]">
                <AlertTriangle
                  className="h-4 w-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  <strong>Partial forecast variables:</strong> Open-Meteo did not
                  return{" "}
                  <code className="font-mono">
                    {liveBundle.missing_variables.join(", ")}
                  </code>{" "}
                  for this coordinate/hour. Confidence and limitations reflect
                  missing inputs.
                </span>
              </div>
            )}

            {/* Core Weather Conditions */}
            <section aria-label="Crop weather readings">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <MetricCard
                  label="Air Temperature (2m)"
                  value={formatTemperature(displayTempC, unit)}
                  sublabel={`24h forecast min: ${formatTemperature(
                    displayOvernightMinC,
                    unit
                  )}`}
                  provenance={useLiveMetrics ? "Open-Meteo" : "Demo Weather"}
                  icon={Thermometer}
                  accentClass="bg-[#EDF5EF] text-[#123B2A]"
                />
                <MetricCard
                  label="Relative Humidity (2m)"
                  value={`${displayHumidity.toFixed(0)}%`}
                  sublabel={
                    spreadC !== null
                      ? `Dew-point spread: ${formatTemperatureDelta(
                          spreadC,
                          unit
                        )}`
                      : "Dew point unavailable"
                  }
                  provenance={useLiveMetrics ? "Open-Meteo" : "Demo Weather"}
                  icon={Droplets}
                  accentClass="bg-[#8EDCE6]/30 text-[#0F4952]"
                />
                <MetricCard
                  label="Dew Point (2m)"
                  value={
                    displayDewPointC !== null
                      ? formatTemperature(displayDewPointC, unit)
                      : "Unavailable"
                  }
                  sublabel={
                    displaySoilTempC !== null
                      ? `Soil 0cm: ${formatTemperature(displaySoilTempC, unit)}`
                      : "Soil 0cm unavailable"
                  }
                  provenance={useLiveMetrics ? "Open-Meteo" : "Mock Calculated"}
                  icon={CloudRain}
                  accentClass="bg-[#B9DDF5]/35 text-[#144369]"
                />
                <MetricCard
                  label="Wind, Cloud & Precip"
                  value={
                    displayWindKmh !== null
                      ? `${displayWindKmh.toFixed(1)} km/h`
                      : "Unavailable"
                  }
                  sublabel={`Cloud: ${
                    displayCloudPct !== null
                      ? `${displayCloudPct.toFixed(0)}%`
                      : "N/A"
                  } · Precip: ${
                    displayPrecipMm !== null
                      ? `${displayPrecipMm.toFixed(1)} mm`
                      : "N/A"
                  }`}
                  provenance={useLiveMetrics ? "Open-Meteo" : "Demo Weather"}
                  icon={Wind}
                  accentClass="bg-[#EDF5EF] text-[#238B57]"
                />
              </div>
            </section>

            {/* Separate Dew & Frost Risk Gauges */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <RiskGauge
                indicator={activeDewRisk}
                footnote="Rule-based 0–100 moisture indicator."
              />
              <RiskGauge
                indicator={activeFrostRisk}
                footnote={
                  useLiveMetrics
                    ? engineBundle.assessment.frost_condition
                        .air_temp_not_leaf_temp_notice
                    : "2m air temp does not directly confirm leaf frost."
                }
              />
            </section>

            {/* Crop Vulnerability Assessment */}
            <section>
              <CropVulnerabilityPanel
                profile={activeProfileView}
                unit={unit}
              />
            </section>

            {/* 24-Hour Weather & Hourly Risk Timeline Charts */}
            <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <EnvironmentalChart
                title="24-Hour Temperature vs. Dew Point & Humidity"
                description={
                  useLiveMetrics
                    ? `Live Open-Meteo hourly forecast (${liveBundle.timezone})`
                    : `Mock 24h atmospheric curve for ${profile.name}`
                }
                data={liveHourlyChartData}
                unit={unit}
                provenanceLabel={
                  useLiveMetrics ? "Open-Meteo Hourly" : "Demo Forecast"
                }
                height={280}
              />
              <CropRiskTimeline
                data={liveHourlyChartData}
                plotName={activeLabel}
              />
            </section>

            {/* Risk Factors & Recommendations */}
            <section>
              <CropRiskExplanation profile={activeProfileView} />
            </section>

            {/* Confidence, Data Quality & Limitations */}
            <section>
              <DataQualityCard
                sourceLabel={activeDataSourceLabel}
                timestamp={activeTimestampLabel}
                confidenceLabel={
                  useLiveMetrics
                    ? engineBundle.assessment.confidence.toUpperCase()
                    : profile.frostRisk.confidence
                }
                dataQualityLabel={
                  useLiveMetrics
                    ? engineBundle.assessment.data_quality === "good"
                      ? "Live Complete"
                      : "Live Partial"
                    : "Mock Complete"
                }
                limitations={
                  useLiveMetrics
                    ? engineBundle.assessment.limitations
                    : [
                        "Demo Snapshot mode uses static mock data; switch to Live Open-Meteo + Python Engine for real assessments.",
                        "Air temperature at 2 metres does not equal exposed crop leaf or bud surface temperature.",
                      ]
                }
              />
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}

export default function CropGuardPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <DashboardSkeleton rows={2} />
        </AppShell>
      }
    >
      <CropGuardPageContent />
    </Suspense>
  );
}
