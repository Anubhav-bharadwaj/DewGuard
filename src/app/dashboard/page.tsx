"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  MapPin,
  Thermometer,
  Droplets,
  Wind,
  CloudRain,
  Sprout,
  Home,
  RefreshCw,
  AlertTriangle,
  UserPlus,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { MetricCard } from "@/components/dashboard/MetricCard";
import {
  CropOverviewCard,
  IndoorOverviewCard,
} from "@/components/dashboard/OverviewModuleCards";
import { RecentAlertsCard } from "@/components/dashboard/RecentAlertsCard";
import { EnvironmentalChart } from "@/components/charts/EnvironmentalChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DashboardSkeleton,
  ErrorState,
} from "@/components/ui/state-feedback";
import { usePreferences } from "@/hooks/usePreferences";
import {
  evaluateCropRiskEngine,
  evaluateIndoorRiskEngine,
  fetchLiveWeatherForecast,
  fetchStoredProfiles,
} from "@/lib/api";
import {
  buildSelectableLocations,
  resolveSelectedLocation,
} from "@/lib/locations";
import { formatTemperature, formatTemperatureDelta } from "@/lib/formatters";
import {
  formatHourLabel,
  mapCropTypeToContract,
  mapRoomTypeToContract,
  mapStageToContract,
  selectCurrentForecastIndex,
  toUiConfidence,
  toUiRiskLevel,
} from "@/lib/risk-mappers";
import type {
  CropProfile,
  CropRiskBundleResultContract,
  EnvironmentalAlert,
  FarmProfileContract,
  HourlyEnvironmentalPoint,
  IndoorEnvironmentalReadingContract,
  IndoorRiskBundleResultContract,
  IndoorRoomProfile,
  WeatherForecastBundleContract,
} from "@/types";
import { cn } from "@/lib/utils";

interface LiveOverviewState {
  weather: WeatherForecastBundleContract;
  cropEngine: CropRiskBundleResultContract;
  indoorEngine: IndoorRiskBundleResultContract;
}

export default function DashboardPage() {
  const { preferences, activeOperatorProfile } = usePreferences();
  const [overrideLocationId, setOverrideLocationId] = useState<string | null>(
    null
  );
  const [savedFarms, setSavedFarms] = useState<FarmProfileContract[]>([]);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [liveData, setLiveData] = useState<LiveOverviewState | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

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

  const selectedLocationId =
    overrideLocationId ?? preferences.preferredLocationId;

  const selectableLocations = buildSelectableLocations(
    preferences.customLocation,
    savedFarms
  );
  const activeLocation = resolveSelectedLocation(
    selectedLocationId,
    preferences.customLocation,
    savedFarms
  );

  const cropProfile = activeLocation.cropProfile;
  const indoorRoom = activeLocation.indoorRoom;

  const requestKey = `${activeLocation.id}:${cropProfile.latitude.toFixed(
    4
  )},${cropProfile.longitude.toFixed(4)}:${refreshNonce}`;
  const isLoading = loadedKey !== requestKey && fetchError === null;

  const triggerRefresh = useCallback(() => {
    setFetchError(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadOverview() {
      const weatherRes = await fetchLiveWeatherForecast({
        latitude: cropProfile.latitude,
        longitude: cropProfile.longitude,
        regionLabel: cropProfile.name,
        forecastDays: 2,
        refresh: refreshNonce > 0,
      });

      if (cancelled) return;
      if (!weatherRes.ok) {
        setLiveData(null);
        setFetchError(weatherRes.error);
        setLoadedKey(requestKey);
        return;
      }

      const weather = weatherRes.data;
      const currentIdx = selectCurrentForecastIndex(weather.hourly_readings);
      const next24 = weather.hourly_readings.slice(currentIdx, currentIdx + 24);
      const evalReadings = next24.length > 0 ? next24 : weather.hourly_readings;

      const indoorHistory: IndoorEnvironmentalReadingContract[] =
        indoorRoom.historySeries.map((pt, idx) => {
          const isLast = idx === indoorRoom.historySeries.length - 1;
          return {
            timestamp: `2026-12-17T${pt.time}:00+05:30`,
            temperature_c: pt.temperatureC,
            relative_humidity: pt.humidity,
            surface_temperature_c: isLast ? indoorRoom.surfaceTempC : null,
            elevated_humidity_hours: isLast
              ? indoorRoom.elevatedHumidityHours
              : null,
            source: "sensor_reading",
            data_quality: indoorRoom.surfaceTempC !== null ? "good" : "partial",
          };
        });

      const [cropRes, indoorRes] = await Promise.all([
        evaluateCropRiskEngine({
          profile: {
            profile_id: cropProfile.id,
            name: cropProfile.name,
            location: {
              latitude: cropProfile.latitude,
              longitude: cropProfile.longitude,
              region_label: cropProfile.region,
            },
            crop: mapCropTypeToContract(cropProfile.cropType),
            growth_stage: mapStageToContract(cropProfile.growthStage),
            farm_size_acres: cropProfile.areaAcres,
          },
          readings: evalReadings,
          spot_index: 0,
        }),
        evaluateIndoorRiskEngine({
          profile_id: indoorRoom.propertyName.toLowerCase().includes("greenfield")
            ? "greenfield"
            : "oakridge",
          room_id: indoorRoom.id,
          room_type: mapRoomTypeToContract(indoorRoom.roomType),
          location_label: `${indoorRoom.propertyName} — ${indoorRoom.roomName}`,
          history: indoorHistory,
        }),
      ]);

      if (cancelled) return;
      if (!cropRes.ok) {
        setLiveData(null);
        setFetchError(cropRes.error);
        setLoadedKey(requestKey);
        return;
      }
      if (!indoorRes.ok) {
        setLiveData(null);
        setFetchError(indoorRes.error);
        setLoadedKey(requestKey);
        return;
      }

      setLiveData({
        weather,
        cropEngine: cropRes.data,
        indoorEngine: indoorRes.data,
      });
      setFetchError(null);
      setLoadedKey(requestKey);
    }

    void loadOverview();

    return () => {
      cancelled = true;
    };
  }, [
    requestKey,
    refreshNonce,
    cropProfile.id,
    cropProfile.name,
    cropProfile.latitude,
    cropProfile.longitude,
    cropProfile.region,
    cropProfile.cropType,
    cropProfile.growthStage,
    cropProfile.areaAcres,
    indoorRoom.id,
    indoorRoom.propertyName,
    indoorRoom.roomName,
    indoorRoom.roomType,
    indoorRoom.historySeries,
    indoorRoom.surfaceTempC,
    indoorRoom.elevatedHumidityHours,
  ]);

  const unit = preferences.temperatureUnit;
  const hasLive = liveData !== null && !isLoading;

  const currentIdx = hasLive
    ? selectCurrentForecastIndex(liveData.weather.hourly_readings)
    : 0;
  const currentWeather = hasLive
    ? liveData.weather.hourly_readings[currentIdx]
    : null;
  const next24Weather = hasLive
    ? liveData.weather.hourly_readings.slice(currentIdx, currentIdx + 24)
    : [];

  const liveCropView: CropProfile | null =
    hasLive && currentWeather
      ? {
          ...cropProfile,
          currentTempC: currentWeather.temperature_2m_c,
          relativeHumidity: currentWeather.relative_humidity_2m,
          dewPointC:
            currentWeather.dew_point_2m_c ?? currentWeather.temperature_2m_c,
          overnightMinC: Math.min(
            ...next24Weather.map((r) => r.temperature_2m_c)
          ),
          windKmh: currentWeather.wind_speed_10m_kmh ?? 0,
          cloudCoverPct: currentWeather.cloud_cover_pct ?? 0,
          dewRisk: {
            label: "Dew Likelihood",
            score: liveData.cropEngine.assessment.dew_likelihood.score,
            level: toUiRiskLevel(
              liveData.cropEngine.assessment.dew_likelihood.level
            ),
            confidence: toUiConfidence(
              liveData.cropEngine.assessment.confidence
            ),
            explanation:
              liveData.cropEngine.assessment.dew_likelihood.explanation,
          },
          frostRisk: {
            label: "Frost Condition",
            score: liveData.cropEngine.assessment.frost_condition.score,
            level: toUiRiskLevel(
              liveData.cropEngine.assessment.frost_condition.level
            ),
            confidence: toUiConfidence(
              liveData.cropEngine.assessment.confidence
            ),
            explanation:
              liveData.cropEngine.assessment.frost_condition.explanation,
          },
        }
      : null;

  const liveIndoorView: IndoorRoomProfile | null = hasLive
    ? {
        ...indoorRoom,
        estimatedDewPointC: liveData.indoorEngine.estimated_dew_point_c,
        condensationRisk: {
          label: "Condensation Risk",
          score: liveData.indoorEngine.assessment.condensation_risk.score,
          level: toUiRiskLevel(
            liveData.indoorEngine.assessment.condensation_risk.level
          ),
          confidence: toUiConfidence(
            liveData.indoorEngine.assessment.confidence
          ),
          explanation:
            liveData.indoorEngine.assessment.condensation_risk.explanation,
        },
        mouldRisk: {
          label: "Mould-Conducive Conditions",
          score:
            liveData.indoorEngine.assessment.mould_conducive_conditions.score,
          level: toUiRiskLevel(
            liveData.indoorEngine.assessment.mould_conducive_conditions.level
          ),
          confidence: toUiConfidence(
            liveData.indoorEngine.assessment.confidence
          ),
          explanation:
            liveData.indoorEngine.assessment.mould_conducive_conditions
              .explanation,
        },
      }
    : null;

  const chartData: HourlyEnvironmentalPoint[] = hasLive
    ? next24Weather.map((pt) => ({
        time: formatHourLabel(pt.timestamp),
        temperatureC: pt.temperature_2m_c,
        dewPointC: pt.dew_point_2m_c ?? pt.temperature_2m_c,
        humidity: pt.relative_humidity_2m,
      }))
    : [];

  const derivedAlerts: EnvironmentalAlert[] = hasLive
    ? [
        {
          id: "live-crop-frost",
          title: `Crop Frost Outlook (${liveData.cropEngine.assessment.frost_condition.level.toUpperCase()})`,
          category: "Crop Frost",
          module: "crop",
          severity: toUiRiskLevel(
            liveData.cropEngine.assessment.frost_condition.level
          ),
          locationName: cropProfile.name,
          timestamp: `Live · ${liveData.weather.fetched_at.slice(11, 19)} UTC`,
          description:
            liveData.cropEngine.assessment.frost_condition.explanation,
          recommendedAction:
            liveData.cropEngine.assessment.recommendations[0]?.action ??
            "Verify canopy conditions on-site.",
          isMock: false,
        },
        {
          id: "live-crop-dew",
          title: `Crop Dew Likelihood (${liveData.cropEngine.assessment.dew_likelihood.level.toUpperCase()})`,
          category: "Crop Dew",
          module: "crop",
          severity: toUiRiskLevel(
            liveData.cropEngine.assessment.dew_likelihood.level
          ),
          locationName: cropProfile.name,
          timestamp: `Live · ${liveData.weather.fetched_at.slice(11, 19)} UTC`,
          description:
            liveData.cropEngine.assessment.dew_likelihood.explanation,
          recommendedAction:
            liveData.cropEngine.assessment.recommendations[0]?.action ??
            "Monitor morning canopy drying.",
          isMock: false,
        },
        {
          id: "live-indoor-cond",
          title: `Indoor Condensation (${liveData.indoorEngine.assessment.condensation_risk.level.toUpperCase()})`,
          category: "Indoor Condensation",
          module: "indoor",
          severity: toUiRiskLevel(
            liveData.indoorEngine.assessment.condensation_risk.level
          ),
          locationName: indoorRoom.roomName,
          timestamp: `Engine · ${liveData.indoorEngine.assessment.timestamp.slice(
            11,
            19
          )}`,
          description:
            liveData.indoorEngine.assessment.condensation_risk.explanation,
          recommendedAction:
            liveData.indoorEngine.assessment.recommendations[0]?.action ??
            "Check room ventilation.",
          isMock: false,
        },
        {
          id: "live-indoor-mould",
          title: `Indoor Moisture Persistence (${liveData.indoorEngine.assessment.mould_conducive_conditions.level.toUpperCase()})`,
          category: "Mould Conditions",
          module: "indoor",
          severity: toUiRiskLevel(
            liveData.indoorEngine.assessment.mould_conducive_conditions.level
          ),
          locationName: indoorRoom.roomName,
          timestamp: `Engine · ${liveData.indoorEngine.assessment.timestamp.slice(
            11,
            19
          )}`,
          description:
            liveData.indoorEngine.assessment.mould_conducive_conditions
              .explanation,
          recommendedAction:
            liveData.indoorEngine.assessment.recommendations[0]?.action ??
            "Maintain airflow.",
          isMock: false,
        },
      ]
    : [];

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Location Selector & Quick Module Navigation */}
        <section className="rounded-2xl border border-[#DCE4DC] bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_2px_12px_-4px_rgba(18,59,42,0.05)]">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#238B57]">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Active Location Profile</span>
              {hasLive && (
                <Badge variant="primary" className="text-[11px]">
                  Open-Meteo + Python Engines
                </Badge>
              )}
              {hasLive && liveData.weather.missing_variables.length > 0 && (
                <Badge variant="amber" className="text-[11px]">
                  Partial: missing {liveData.weather.missing_variables.join(", ")}
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold text-[#17251D]">
                Welcome back, {preferences.profileName}
              </h2>
              <Badge
                variant={activeOperatorProfile.isDemo ? "demo" : "primary"}
                className="text-[11px]"
              >
                {activeOperatorProfile.isDemo ? "Mock Profile" : "Your Profile"}
              </Badge>
              <Button asChild variant="outline" size="sm" className="h-8">
                <Link href="/settings?createProfile=1#operator-profiles">
                  <UserPlus className="h-3.5 w-3.5 text-[#238B57]" aria-hidden="true" />
                  Create Your Own Profile
                </Link>
              </Button>
            </div>
            <p className="text-xs text-[#53635A]">
              {hasLive
                ? `Live forecast timezone ${liveData.weather.timezone} · Fetched ${liveData.weather.fetched_at.slice(
                    11,
                    19
                  )} UTC · Confidence: Crop (${liveData.cropEngine.assessment.confidence}), Indoor (${liveData.indoorEngine.assessment.confidence})`
                : activeLocation.summaryNote}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="w-full sm:w-72">
              <Select
                value={activeLocation.id}
                onValueChange={(val) => {
                  setFetchError(null);
                  setOverrideLocationId(val);
                }}
              >
                <SelectTrigger aria-label="Select location profile">
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  {selectableLocations.map((loc) => (
                    <SelectItem key={loc.id} value={loc.id}>
                      {loc.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading}
                onClick={triggerRefresh}
                className="h-10"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", isLoading && "animate-spin")}
                  aria-hidden="true"
                />
                Refresh
              </Button>
              <div className="flex items-center gap-2 whitespace-nowrap">
                <Button asChild variant="forest" size="default">
                  <Link href="/crop-guard">
                    <Sprout className="h-4 w-4 text-[#B7E4C7]" aria-hidden="true" />
                    Crop Guard
                  </Link>
                </Button>
                <Button asChild variant="outline" size="default">
                  <Link href="/indoor-guard">
                    <Home className="h-4 w-4 text-[#144369]" aria-hidden="true" />
                    Indoor Guard
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        {isLoading && <DashboardSkeleton rows={2} />}

        {!isLoading && fetchError && (
          <ErrorState
            title="Live Backend Overview Unavailable"
            description={`${fetchError} DewGuard does not silently substitute mock results when live weather or risk engine requests fail.`}
            onRetry={triggerRefresh}
          />
        )}

        {hasLive && currentWeather && liveCropView && liveIndoorView && (
          <>
            {liveData.weather.missing_variables.length > 0 && (
              <div className="rounded-2xl border border-[#F4B942]/60 bg-[#FEF8E8] px-4 py-3 flex items-start gap-2.5 text-xs text-[#7A5200]">
                <AlertTriangle
                  className="h-4 w-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  <strong>Partial weather data:</strong>{" "}
                  <code className="font-mono">
                    {liveData.weather.missing_variables.join(", ")}
                  </code>{" "}
                  not returned for this location; missing variables are
                  disclosed in module confidence.
                </span>
              </div>
            )}

            {/* Current Environmental Conditions Cards */}
            <section aria-label="Live environmental readings">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <MetricCard
                  label="Air Temperature (Outdoor)"
                  value={formatTemperature(currentWeather.temperature_2m_c, unit)}
                  sublabel={`24h min ${formatTemperature(
                    liveCropView.overnightMinC,
                    unit
                  )}`}
                  provenance="Open-Meteo Live"
                  icon={Thermometer}
                  accentClass="bg-[#EDF5EF] text-[#123B2A]"
                />
                <MetricCard
                  label="Relative Humidity"
                  value={`${currentWeather.relative_humidity_2m.toFixed(0)}%`}
                  sublabel={`Indoor ref room: ${indoorRoom.relativeHumidity}% RH`}
                  provenance="Open-Meteo Live"
                  icon={Droplets}
                  accentClass="bg-[#8EDCE6]/25 text-[#0F4952]"
                />
                <MetricCard
                  label="Outdoor Dew Point"
                  value={
                    currentWeather.dew_point_2m_c !== null &&
                    currentWeather.dew_point_2m_c !== undefined
                      ? formatTemperature(currentWeather.dew_point_2m_c, unit)
                      : "Unavailable"
                  }
                  sublabel={
                    currentWeather.dew_point_2m_c !== null &&
                    currentWeather.dew_point_2m_c !== undefined
                      ? `Spread: ${formatTemperatureDelta(
                          Number(
                            (
                              currentWeather.temperature_2m_c -
                              currentWeather.dew_point_2m_c
                            ).toFixed(1)
                          ),
                          unit
                        )}`
                      : "Dew point missing"
                  }
                  provenance="Open-Meteo Live"
                  icon={CloudRain}
                  accentClass="bg-[#B9DDF5]/35 text-[#144369]"
                />
                <MetricCard
                  label="Wind & Sky Context"
                  value={
                    currentWeather.wind_speed_10m_kmh !== null &&
                    currentWeather.wind_speed_10m_kmh !== undefined
                      ? `${currentWeather.wind_speed_10m_kmh.toFixed(1)} km/h`
                      : "Unavailable"
                  }
                  sublabel={`Cloud cover: ${
                    currentWeather.cloud_cover_pct !== null &&
                    currentWeather.cloud_cover_pct !== undefined
                      ? `${currentWeather.cloud_cover_pct.toFixed(0)}%`
                      : "N/A"
                  }`}
                  provenance="Open-Meteo Live"
                  icon={Wind}
                  accentClass="bg-[#EDF5EF] text-[#238B57]"
                />
              </div>
            </section>

            {/* Dual Module Risk Overviews */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <CropOverviewCard crop={liveCropView} unit={unit} />
              <IndoorOverviewCard room={liveIndoorView} unit={unit} />
            </section>

            {/* 24-Hour Temperature & Humidity Chart */}
            <section>
              <EnvironmentalChart
                title="24-Hour Temperature, Dew Point & Humidity Trend"
                description={`Live Open-Meteo 24-hour curve for ${cropProfile.name} (${liveData.weather.timezone})`}
                data={chartData}
                unit={unit}
                provenanceLabel="Open-Meteo Live Forecast"
                height={310}
              />
            </section>

            {/* Live Risk Summaries */}
            <section>
              <RecentAlertsCard alerts={derivedAlerts} />
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
