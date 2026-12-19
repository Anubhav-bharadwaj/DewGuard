"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Thermometer,
  Droplets,
  CloudRain,
  Gauge,
  SlidersHorizontal,
  RotateCcw,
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
import { evaluateIndoorRiskEngine } from "@/lib/api";
import { formatTemperature, formatTemperatureDelta } from "@/lib/formatters";
import {
  mapRoomTypeToContract,
  toUiConfidence,
  toUiRiskLevel,
} from "@/lib/risk-mappers";
import { isValidHumidity, isValidIndoorTempC } from "@/lib/validation";
import type {
  IndoorEnvironmentalReadingContract,
  IndoorRiskBundleResultContract,
  RiskIndicator,
} from "@/types";

export default function IndoorGuardPage() {
  const { preferences } = usePreferences();
  const [selectedRoomId, setSelectedRoomId] = useState(MOCK_INDOOR_ROOMS[0].id);

  const room =
    MOCK_INDOOR_ROOMS.find((r) => r.id === selectedRoomId) ??
    MOCK_INDOOR_ROOMS[0];

  // Manual sensor override inputs (always in °C to match backend contract)
  const [overrideValues, setOverrideValues] = useState<{
    tempC: number;
    rh: number;
    surfaceC: number | null;
  } | null>(null);

  const [tempInput, setTempInput] = useState(String(room.temperatureC));
  const [rhInput, setRhInput] = useState(String(room.relativeHumidity));
  const [surfaceInput, setSurfaceInput] = useState(
    room.surfaceTempC !== null ? String(room.surfaceTempC) : ""
  );
  const [formError, setFormError] = useState<string | null>(null);

  const [engineBundle, setEngineBundle] =
    useState<IndoorRiskBundleResultContract | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [engineError, setEngineError] = useState<string | null>(null);

  const activeTempC = overrideValues ? overrideValues.tempC : room.temperatureC;
  const activeRh = overrideValues ? overrideValues.rh : room.relativeHumidity;
  const activeSurfaceC = overrideValues
    ? overrideValues.surfaceC
    : room.surfaceTempC;

  const requestKey = `${room.id}:${activeTempC}:${activeRh}:${
    activeSurfaceC ?? "none"
  }:${refreshNonce}`;

  const loadingEngine = loadedKey !== requestKey && engineError === null;

  const triggerRetry = useCallback(() => {
    setEngineError(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const baseDate = "2026-12-17";
    const historyPayload: IndoorEnvironmentalReadingContract[] =
      room.historySeries.map((pt, idx) => {
        const isLast = idx === room.historySeries.length - 1;
        return {
          timestamp: `${baseDate}T${pt.time}:00+05:30`,
          temperature_c: isLast ? activeTempC : pt.temperatureC,
          relative_humidity: isLast ? activeRh : pt.humidity,
          surface_temperature_c: isLast ? activeSurfaceC : null,
          elevated_humidity_hours: isLast ? room.elevatedHumidityHours : null,
          source: overrideValues ? "manual_entry" : "sensor_reading",
          data_quality: activeSurfaceC !== null ? "good" : "partial",
        };
      });

    const indoorProfileId = room.propertyName.toLowerCase().includes("greenfield")
      ? "greenfield"
      : "oakridge";

    evaluateIndoorRiskEngine({
      profile_id: indoorProfileId,
      room_id: room.id,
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
    room.propertyName,
    room.roomName,
    room.roomType,
    room.historySeries,
    room.elevatedHumidityHours,
    activeTempC,
    activeRh,
    activeSurfaceC,
    overrideValues,
    requestKey,
  ]);

  const handleSelectRoom = (id: string) => {
    const next =
      MOCK_INDOOR_ROOMS.find((r) => r.id === id) ?? MOCK_INDOOR_ROOMS[0];
    setSelectedRoomId(id);
    setOverrideValues(null);
    setFormError(null);
    setEngineError(null);
    setTempInput(String(next.temperatureC));
    setRhInput(String(next.relativeHumidity));
    setSurfaceInput(
      next.surfaceTempC !== null ? String(next.surfaceTempC) : ""
    );
  };

  const handleEvaluateManual = (e: React.FormEvent) => {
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
    setOverrideValues({
      tempC: parsedTemp,
      rh: parsedRh,
      surfaceC: parsedSurface,
    });
  };

  const handleResetManual = () => {
    setOverrideValues(null);
    setFormError(null);
    setEngineError(null);
    setTempInput(String(room.temperatureC));
    setRhInput(String(room.relativeHumidity));
    setSurfaceInput(
      room.surfaceTempC !== null ? String(room.surfaceTempC) : ""
    );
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

  return (
    <AppShell>
      <div className="space-y-6">
        <IndoorRoomHeader
          rooms={MOCK_INDOOR_ROOMS}
          selectedRoom={{
            ...room,
            dataSourceLabel: overrideValues
              ? "Manual Entry · Python Indoor Engine"
              : `${room.dataSourceLabel} · Python Engine`,
          }}
          onSelectRoom={handleSelectRoom}
        />

        {/* Manual / Simulated Sensor Input Bar */}
        <Card>
          <CardContent className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#123B2A]">
                <SlidersHorizontal
                  className="h-4 w-4 text-[#238B57]"
                  aria-hidden="true"
                />
                <span>
                  Test Indoor Readings with Python Risk Engine (Inputs in °C &amp;
                  % RH)
                </span>
              </div>
              {overrideValues && (
                <Badge variant="primary">Custom Readings Active</Badge>
              )}
            </div>

            <form
              onSubmit={handleEvaluateManual}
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
                  onChange={(e) => setTempInput(e.target.value)}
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
                  onChange={(e) => setRhInput(e.target.value)}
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
                  onChange={(e) => setSurfaceInput(e.target.value)}
                  placeholder="Blank = unmeasured"
                  className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-xs font-mono text-[#17251D] placeholder:text-[#718078] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                />
              </div>

              <div className="flex items-center gap-2">
                <Button type="submit" variant="primary" size="sm" className="h-9 flex-1">
                  Evaluate
                </Button>
                {overrideValues && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetManual}
                    className="h-9"
                    aria-label="Reset room readings"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </form>

            {formError && (
              <p className="text-xs font-medium text-[#9B1C1C]">{formError}</p>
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
                  provenance={overrideValues ? "Manual Entry" : "Mock Sensor"}
                  icon={Thermometer}
                  accentClass="bg-[#EDF5EF] text-[#123B2A]"
                />
                <MetricCard
                  label="Relative Humidity"
                  value={`${activeRh}%`}
                  sublabel={`${engineBundle.elevated_humidity_count} of ${room.historySeries.length} intervals ≥70% RH`}
                  provenance={overrideValues ? "Manual Entry" : "Mock Sensor"}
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
                subtitle="Python Indoor Engine · Surface-to-dew-point check"
                footnote={
                  activeSurfaceC !== null
                    ? `Surface ${formatTemperature(
                        activeSurfaceC,
                        unit
                      )} vs. dew point ${formatTemperature(
                        displayDewPointC,
                        unit
                      )}.`
                    : "Surface temperature unavailable — limitation explicitly disclosed."
                }
              />
              <RiskGauge
                indicator={activeMouldRisk}
                subtitle={`Duration factor: ${engineBundle.assessment.mould_conducive_conditions.duration_factor.replaceAll(
                  "_",
                  " "
                )}`}
                footnote="Indicates mould-conducive moisture persistence only; does not detect biological mould."
              />
            </section>

            {/* Charts: Humidity/Temp History & Cross-Room Comparison */}
            <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <EnvironmentalChart
                title="Indoor Temperature, Dew Point & Humidity History"
                description={`24-hour indoor telemetry for ${room.roomName}`}
                data={room.historySeries}
                unit={unit}
                provenanceLabel="Demo Sensor History"
                height={280}
              />
              <IndoorRoomComparisonChart
                rooms={MOCK_INDOOR_ROOMS}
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
                  overrideValues
                    ? `Manual Entry + Python Indoor Engine · ${room.propertyName}`
                    : `${room.dataSourceLabel} + Python Indoor Engine · ${room.propertyName}`
                }
                timestamp={room.lastUpdated}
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
