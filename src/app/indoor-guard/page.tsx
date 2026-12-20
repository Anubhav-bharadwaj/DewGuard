"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  Thermometer,
  Droplets,
  CloudRain,
  Gauge,
  SlidersHorizontal,
  RotateCcw,
  CheckCircle2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { IndoorRoomHeader } from "@/components/indoor/IndoorRoomHeader";
import { IndoorActionsPanel } from "@/components/indoor/IndoorActionsPanel";
import { IndoorRoomComparisonChart } from "@/components/indoor/IndoorRoomComparisonChart";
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
import { MOCK_INDOOR_ROOMS } from "@/data/mockIndoorData";
import { usePreferences } from "@/hooks/usePreferences";
import {
  evaluateIndoorRiskEngine,
  fetchStoredProfiles,
  saveStoredProfile,
} from "@/lib/api";
import {
  appendRoomReading,
  clearRoomReadings,
  formatLocalTimeLabel,
  toIndoorChartPoints,
  useRoomReadings,
} from "@/lib/indoorReadings";
import {
  estimateDewPointC,
  indoorContractToRoomProfiles,
} from "@/lib/locations";
import { formatTemperature, formatTemperatureDelta } from "@/lib/formatters";
import {
  mapRoomTypeToContract,
  toUiConfidence,
  toUiRiskLevel,
} from "@/lib/risk-mappers";
import { isValidHumidity, isValidIndoorTempC } from "@/lib/validation";
import type {
  HourlyEnvironmentalPoint,
  IndoorEnvironmentalReadingContract,
  IndoorPropertyProfileContract,
  IndoorRiskBundleResultContract,
  IndoorRoomProfile,
  RiskIndicator,
} from "@/types";

function buildRecentIsoTimestamp(hoursAgo: number): string {
  const dt = new Date(Date.now() - hoursAgo * 3600 * 1000);
  return dt.toISOString();
}

function IndoorGuardPageContent() {
  const searchParams = useSearchParams();
  const roomIdParam = searchParams.get("roomId");
  const { preferences } = usePreferences();

  const [overrideRoomId, setOverrideRoomId] = useState<string | null>(null);
  const [savedProperties, setSavedProperties] = useState<
    IndoorPropertyProfileContract[]
  >([]);

  useEffect(() => {
    let cancelled = false;
    fetchStoredProfiles().then((res) => {
      if (cancelled || !res.ok) return;
      setSavedProperties(
        res.data.profiles
          .filter((env) => env.profile_type === "indoor")
          .map((env) => env.profile as IndoorPropertyProfileContract)
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const savedRooms = savedProperties.flatMap(indoorContractToRoomProfiles);
  const allRooms: IndoorRoomProfile[] = [...savedRooms, ...MOCK_INDOOR_ROOMS];

  const defaultRoomId =
    roomIdParam && allRooms.some((r) => r.id === roomIdParam)
      ? roomIdParam
      : allRooms[0].id;

  const selectedRoomId = overrideRoomId ?? defaultRoomId;
  const room =
    allRooms.find((r) => r.id === selectedRoomId) ?? allRooms[0];

  const loggedReadings = useRoomReadings(room.id);
  const latestLogged =
    loggedReadings.length > 0
      ? loggedReadings[loggedReadings.length - 1]
      : null;

  const activeTempC = latestLogged
    ? latestLogged.temperatureC
    : room.temperatureC;
  const activeRh = latestLogged
    ? latestLogged.relativeHumidity
    : room.relativeHumidity;
  const activeSurfaceC = latestLogged
    ? latestLogged.surfaceTempC
    : room.surfaceTempC;

  // Editable reading inputs (always in °C to match backend contract)
  const [tempInputOverride, setTempInputOverride] = useState<string | null>(
    null
  );
  const [rhInputOverride, setRhInputOverride] = useState<string | null>(null);
  const [surfaceInputOverride, setSurfaceInputOverride] = useState<
    string | null
  >(null);

  const tempInput = tempInputOverride ?? String(activeTempC);
  const rhInput = rhInputOverride ?? String(activeRh);
  const surfaceInput =
    surfaceInputOverride ??
    (activeSurfaceC !== null ? String(activeSurfaceC) : "");

  const [formError, setFormError] = useState<string | null>(null);
  const [logNotice, setLogNotice] = useState<string | null>(null);
  const [savingReading, setSavingReading] = useState(false);

  const [engineBundle, setEngineBundle] =
    useState<IndoorRiskBundleResultContract | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [engineError, setEngineError] = useState<string | null>(null);

  const requestKey = `${room.id}:${activeTempC}:${activeRh}:${
    activeSurfaceC ?? "none"
  }:${loggedReadings.length}:${refreshNonce}`;

  const loadingEngine = loadedKey !== requestKey && engineError === null;

  const triggerRetry = useCallback(() => {
    setEngineError(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const historyPayload: IndoorEnvironmentalReadingContract[] =
      loggedReadings.length >= 2
        ? loggedReadings.map((pt, idx) => {
            const isLast = idx === loggedReadings.length - 1;
            const elevatedCount = loggedReadings.filter(
              (item) => item.relativeHumidity >= 70
            ).length;
            return {
              timestamp: pt.timestampIso,
              temperature_c: pt.temperatureC,
              relative_humidity: pt.relativeHumidity,
              surface_temperature_c: isLast ? pt.surfaceTempC : null,
              elevated_humidity_hours: isLast ? elevatedCount : null,
              source: pt.source,
              data_quality:
                (isLast ? pt.surfaceTempC : null) !== null ? "good" : "partial",
            };
          })
        : room.historySeries.map((pt, idx) => {
            const isLast = idx === room.historySeries.length - 1;
            const hoursAgo = room.historySeries.length - 1 - idx;
            return {
              timestamp:
                isLast && latestLogged
                  ? latestLogged.timestampIso
                  : buildRecentIsoTimestamp(hoursAgo),
              temperature_c: isLast ? activeTempC : pt.temperatureC,
              relative_humidity: isLast ? activeRh : pt.humidity,
              surface_temperature_c: isLast ? activeSurfaceC : null,
              elevated_humidity_hours: isLast
                ? room.elevatedHumidityHours
                : null,
              source: latestLogged ? "manual_entry" : "sensor_reading",
              data_quality: activeSurfaceC !== null ? "good" : "partial",
            };
          });

    const indoorProfileId =
      room.backendProfileId ??
      (room.propertyName.toLowerCase().includes("greenfield")
        ? "greenfield"
        : "oakridge");

    evaluateIndoorRiskEngine({
      profile_id: indoorProfileId,
      room_id: room.backendRoomId ?? room.id,
      room_type: mapRoomTypeToContract(room.roomType),
      location_label: `${room.propertyName} — ${room.roomName}`,
      history: historyPayload,
    }).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setEngineBundle(res.data);
        setEngineError(null);
      } else {
        setEngineBundle(null);
        setEngineError(res.error);
      }
      setLoadedKey(requestKey);
    });

    return () => {
      cancelled = true;
    };
  }, [
    room.id,
    room.backendProfileId,
    room.backendRoomId,
    room.propertyName,
    room.roomName,
    room.roomType,
    room.historySeries,
    room.elevatedHumidityHours,
    activeTempC,
    activeRh,
    activeSurfaceC,
    latestLogged,
    loggedReadings,
    requestKey,
  ]);

  const handleSelectRoom = (id: string) => {
    setOverrideRoomId(id);
    setTempInputOverride(null);
    setRhInputOverride(null);
    setSurfaceInputOverride(null);
    setFormError(null);
    setLogNotice(null);
    setEngineError(null);
  };

  const handleEvaluateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTemp = Number(tempInput);
    const parsedRh = Number(rhInput);
    const trimmedSurface = surfaceInput.trim();
    const parsedSurface =
      trimmedSurface === "" ? null : Number(trimmedSurface);

    if (!isValidIndoorTempC(parsedTemp)) {
      setFormError("Indoor air temperature must be between -20°C and 60°C.");
      return;
    }
    if (!isValidHumidity(parsedRh)) {
      setFormError("Relative humidity must be between 0% and 100%.");
      return;
    }
    if (
      parsedSurface !== null &&
      (!Number.isFinite(parsedSurface) ||
        parsedSurface < -30 ||
        parsedSurface > 60)
    ) {
      setFormError(
        "Surface temperature must be between -30°C and 60°C (or leave blank if unmeasured)."
      );
      return;
    }

    setFormError(null);
    setEngineError(null);
    setSavingReading(true);

    const now = new Date();
    const roundedTemp = Number(parsedTemp.toFixed(1));
    const roundedRh = Number(parsedRh.toFixed(1));
    const roundedSurface =
      parsedSurface !== null ? Number(parsedSurface.toFixed(1)) : null;

    appendRoomReading(room.id, {
      timestampIso: now.toISOString(),
      timeLabel: formatLocalTimeLabel(now),
      temperatureC: roundedTemp,
      relativeHumidity: roundedRh,
      dewPointC: estimateDewPointC(roundedTemp, roundedRh),
      surfaceTempC: roundedSurface,
      source: "manual_entry",
    });

    if (room.isSaved && room.backendProfileId && room.backendRoomId) {
      const parentProp = savedProperties.find(
        (prop) => prop.profile_id === room.backendProfileId
      );
      if (parentProp) {
        const updatedProp: IndoorPropertyProfileContract = {
          ...parentProp,
          rooms: parentProp.rooms.map((rm) =>
            rm.room_id === room.backendRoomId
              ? {
                  ...rm,
                  temperature_c: roundedTemp,
                  relative_humidity: roundedRh,
                  surface_temperature_c: roundedSurface,
                }
              : rm
          ),
        };
        const saveRes = await saveStoredProfile(updatedProp);
        if (saveRes.ok && saveRes.data.profile_type === "indoor") {
          const savedProfile = saveRes.data
            .profile as IndoorPropertyProfileContract;
          setSavedProperties((prev) =>
            prev.map((item) =>
              item.profile_id === savedProfile.profile_id ? savedProfile : item
            )
          );
        }
      }
    }

    setSavingReading(false);
    setTempInputOverride(null);
    setRhInputOverride(null);
    setSurfaceInputOverride(null);
    setLogNotice(
      room.isSaved
        ? `Logged reading at ${formatLocalTimeLabel(now)} & synced to DynamoDB.`
        : `Logged reading at ${formatLocalTimeLabel(now)} & evaluated.`
    );
    window.setTimeout(() => setLogNotice(null), 4000);
  };

  const handleResetManual = () => {
    clearRoomReadings(room.id);
    setTempInputOverride(null);
    setRhInputOverride(null);
    setSurfaceInputOverride(null);
    setFormError(null);
    setLogNotice(null);
    setEngineError(null);
  };

  const unit = preferences.temperatureUnit;
  const hasEngine = engineBundle !== null && !loadingEngine;

  const displayDewPointC = hasEngine
    ? engineBundle.estimated_dew_point_c
    : room.estimatedDewPointC;
  const displayMarginC = hasEngine
    ? (engineBundle.assessment.condensation_risk.condensation_margin_c ?? null)
    : room.condensationMarginC;

  const surfaceValue =
    activeSurfaceC !== null
      ? formatTemperature(activeSurfaceC, unit)
      : "Not Measured";

  const surfaceSublabel =
    displayMarginC !== null
      ? `Margin vs dew point: ${
          displayMarginC >= 0 ? "+" : ""
        }${formatTemperatureDelta(displayMarginC, unit)}`
      : "No wall/window surface probe connected";

  const activeCondensationRisk: RiskIndicator = hasEngine
    ? {
        label: "Condensation Risk",
        score: engineBundle.assessment.condensation_risk.score,
        level: toUiRiskLevel(engineBundle.assessment.condensation_risk.level),
        confidence: toUiConfidence(engineBundle.assessment.confidence),
        explanation: engineBundle.assessment.condensation_risk.explanation,
      }
    : room.condensationRisk;

  const activeMouldRisk: RiskIndicator = hasEngine
    ? {
        label: "Mould-Conducive Conditions",
        score: engineBundle.assessment.mould_conducive_conditions.score,
        level: toUiRiskLevel(
          engineBundle.assessment.mould_conducive_conditions.level
        ),
        confidence: toUiConfidence(engineBundle.assessment.confidence),
        explanation:
          engineBundle.assessment.mould_conducive_conditions.explanation,
      }
    : room.mouldRisk;

  const activePreventiveActions = hasEngine
    ? engineBundle.assessment.recommendations.map(
        (rec) => `${rec.title}: ${rec.action}`
      )
    : room.preventiveActions;

  const chartSeries: HourlyEnvironmentalPoint[] =
    loggedReadings.length >= 2
      ? toIndoorChartPoints(loggedReadings)
      : loggedReadings.length === 1
      ? [
          ...room.historySeries,
          ...toIndoorChartPoints(loggedReadings),
        ]
      : room.historySeries;

  const chartProvenanceLabel =
    loggedReadings.length > 0
      ? `Logged Telemetry (${loggedReadings.length})`
      : room.isSaved
      ? "Saved Room Baseline"
      : "Demo Sensor History";

  const comparisonRooms: IndoorRoomProfile[] = allRooms.map((item) =>
    item.id === room.id
      ? {
          ...item,
          relativeHumidity: activeRh,
          condensationRisk: activeCondensationRisk,
          mouldRisk: activeMouldRisk,
        }
      : item
  );

  const historyIntervalCount =
    loggedReadings.length >= 2
      ? loggedReadings.length
      : room.historySeries.length;

  return (
    <AppShell>
      <div className="space-y-6">
        <IndoorRoomHeader
          rooms={allRooms}
          selectedRoom={{
            ...room,
            dataSourceLabel: latestLogged
              ? `Logged Reading (${latestLogged.timeLabel}) · Python Engine`
              : `${room.dataSourceLabel} · Python Engine`,
          }}
          onSelectRoom={handleSelectRoom}
        />

        {/* Log & Evaluate Indoor Readings */}
        <Card>
          <CardContent className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#123B2A]">
                <SlidersHorizontal
                  className="h-4 w-4 text-[#238B57]"
                  aria-hidden="true"
                />
                <span>
                  Log &amp; Evaluate Hygrometer Readings (°C &amp; % RH)
                </span>
              </div>
              {loggedReadings.length > 0 && (
                <Badge variant="primary">
                  {loggedReadings.length} Logged{" "}
                  {loggedReadings.length === 1 ? "Reading" : "Readings"}
                </Badge>
              )}
            </div>

            <form
              onSubmit={(e) => void handleEvaluateManual(e)}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div className="space-y-1">
                <label
                  htmlFor="indoor-temp-input"
                  className="block text-[11px] font-medium text-[#53635A]"
                >
                  Room Temp (°C)
                </label>
                <input
                  id="indoor-temp-input"
                  type="number"
                  step="0.1"
                  value={tempInput}
                  onChange={(e) => setTempInputOverride(e.target.value)}
                  className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-xs font-mono text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="indoor-rh-input"
                  className="block text-[11px] font-medium text-[#53635A]"
                >
                  Relative Humidity (%)
                </label>
                <input
                  id="indoor-rh-input"
                  type="number"
                  step="1"
                  value={rhInput}
                  onChange={(e) => setRhInputOverride(e.target.value)}
                  className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-xs font-mono text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="indoor-surface-input"
                  className="block text-[11px] font-medium text-[#53635A]"
                >
                  Surface Temp (°C, optional)
                </label>
                <input
                  id="indoor-surface-input"
                  type="number"
                  step="0.1"
                  value={surfaceInput}
                  onChange={(e) => setSurfaceInputOverride(e.target.value)}
                  placeholder="Blank = unmeasured"
                  className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-xs font-mono text-[#17251D] placeholder:text-[#718078] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                />
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={savingReading}
                  className="h-9 flex-1"
                >
                  {savingReading ? "Saving..." : "Evaluate & Log"}
                </Button>
                {loggedReadings.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetManual}
                    className="h-9"
                    aria-label="Clear logged room readings"
                    title="Clear logged readings"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </form>

            {formError && (
              <p className="text-xs font-medium text-[#9B1C1C]">{formError}</p>
            )}
            {logNotice && !formError && (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#123B2A]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#238B57]" />
                {logNotice}
              </p>
            )}
          </CardContent>
        </Card>

        {loadingEngine && <DashboardSkeleton rows={2} />}

        {!loadingEngine && engineError && (
          <ErrorState
            title="Indoor Risk Engine Evaluation Failed"
            description={engineError}
            onRetry={triggerRetry}
          />
        )}

        {hasEngine && (
          <>
            {/* Core Indoor Sensor Cards */}
            <section aria-label="Indoor sensor readings">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <MetricCard
                  label="Indoor Air Temperature"
                  value={formatTemperature(activeTempC, unit)}
                  sublabel={room.roomType}
                  provenance={
                    latestLogged
                      ? "Logged Entry"
                      : room.isSaved
                      ? "Saved DynamoDB"
                      : "Mock Sensor"
                  }
                  icon={Thermometer}
                  accentClass="bg-[#EDF5EF] text-[#123B2A]"
                />
                <MetricCard
                  label="Relative Humidity"
                  value={`${activeRh}%`}
                  sublabel={`${engineBundle.elevated_humidity_count} of ${historyIntervalCount} intervals ≥70% RH`}
                  provenance={
                    latestLogged
                      ? "Logged Entry"
                      : room.isSaved
                      ? "Saved DynamoDB"
                      : "Mock Sensor"
                  }
                  icon={Droplets}
                  accentClass="bg-[#8EDCE6]/30 text-[#0F4952]"
                />
                <MetricCard
                  label="Calculated Dew Point"
                  value={formatTemperature(displayDewPointC, unit)}
                  sublabel="Magnus formula (Python Indoor Engine)"
                  provenance="Python Calculated"
                  icon={CloudRain}
                  accentClass="bg-[#B9DDF5]/40 text-[#144369]"
                />
                <MetricCard
                  label="Cold Surface Probe"
                  value={surfaceValue}
                  sublabel={surfaceSublabel}
                  provenance={
                    activeSurfaceC !== null ? "Surface Probe" : "Unavailable"
                  }
                  icon={Gauge}
                  accentClass={
                    activeSurfaceC !== null
                      ? "bg-[#FEF8E8] text-[#7A5200]"
                      : "bg-[#F7F9F5] text-[#53635A]"
                  }
                />
              </div>
            </section>

            {/* Separate Condensation & Mould-Conducive Risk Gauges */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <RiskGauge
                indicator={activeCondensationRisk}
                footnote={
                  activeSurfaceC !== null
                    ? `Surface ${formatTemperature(
                        activeSurfaceC,
                        unit
                      )} vs. dew point ${formatTemperature(
                        displayDewPointC,
                        unit
                      )}.`
                    : "No surface probe connected — estimated from air & RH."
                }
              />
              <RiskGauge
                indicator={activeMouldRisk}
                subtitle={`Duration: ${engineBundle.assessment.mould_conducive_conditions.duration_factor.replaceAll(
                  "_",
                  " "
                )}`}
                footnote="Moisture persistence indicator only (not biological mould detection)."
              />
            </section>

            {/* Charts: Humidity/Temp History & Cross-Room Comparison */}
            <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <EnvironmentalChart
                title="Indoor Temperature, Dew Point & Humidity History"
                description={`Indoor telemetry curve for ${room.roomName}`}
                data={chartSeries}
                unit={unit}
                provenanceLabel={chartProvenanceLabel}
                height={280}
              />
              <IndoorRoomComparisonChart
                rooms={comparisonRooms}
                activeRoomId={room.id}
              />
            </section>

            {/* Suggested Preventive Actions */}
            <section>
              <IndoorActionsPanel
                room={{
                  ...room,
                  preventiveActions: activePreventiveActions,
                }}
              />
            </section>

            {/* Confidence, Data Quality & Limitations */}
            <section>
              <DataQualityCard
                sourceLabel={
                  latestLogged
                    ? `Logged Room Reading + Python Indoor Engine · ${room.propertyName}`
                    : `${room.dataSourceLabel} + Python Indoor Engine · ${room.propertyName}`
                }
                timestamp={
                  latestLogged
                    ? `Logged ${latestLogged.timeLabel}`
                    : room.lastUpdated
                }
                confidenceLabel={engineBundle.assessment.confidence.toUpperCase()}
                dataQualityLabel={
                  engineBundle.assessment.data_quality === "good"
                    ? "Full Probes"
                    : "Partial (No Surface)"
                }
                limitations={engineBundle.assessment.limitations}
              />
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}

export default function IndoorGuardPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <DashboardSkeleton rows={2} />
        </AppShell>
      }
    >
      <IndoorGuardPageContent />
    </Suspense>
  );
}
