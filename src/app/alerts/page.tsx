"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Check,
  Clock,
  MapPin,
  ArrowRight,
  RotateCcw,
  RefreshCw,
  Radio,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RiskBadge } from "@/components/dashboard/RiskBadge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DashboardSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/state-feedback";
import { acknowledgeAlert, fetchProfileAlerts } from "@/lib/api";
import { toUiRiskLevel } from "@/lib/risk-mappers";
import type { AlertRecordContract, RiskLevel } from "@/types";
import { cn } from "@/lib/utils";

const SEVERITY_FILTERS: Array<"All" | RiskLevel> = [
  "All",
  "Critical",
  "High",
  "Moderate",
  "Low",
];

function formatCategoryLabel(cat: AlertRecordContract["category"]): string {
  switch (cat) {
    case "crop_dew":
      return "Crop Dew";
    case "crop_frost":
      return "Crop Frost";
    case "indoor_condensation":
      return "Indoor Condensation";
    case "mould_conditions":
      return "Mould Conditions";
  }
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<AlertRecordContract[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [ackError, setAckError] = useState<string | null>(null);

  const [severityFilter, setSeverityFilter] = useState<"All" | RiskLevel>(
    "All"
  );
  const [moduleFilter, setModuleFilter] = useState<"all" | "crop" | "indoor">(
    "all"
  );

  const requestKey = `alerts:${refreshNonce}`;
  const isLoading = loadedKey !== requestKey && fetchError === null;

  const triggerRefresh = useCallback(() => {
    setFetchError(null);
    setAckError(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchProfileAlerts().then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setAlerts(res.data.alerts);
        setFetchError(null);
      } else {
        setAlerts([]);
        setFetchError(res.error);
      }
      setLoadedKey(requestKey);
    });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const handleToggleAck = async (alert: AlertRecordContract) => {
    setAckError(null);
    const nextAck = !alert.acknowledged;
    const res = await acknowledgeAlert(alert.alert_id, nextAck);
    if (!res.ok) {
      setAckError(res.error);
      return;
    }
    setAlerts((prev) =>
      prev.map((item) => (item.alert_id === alert.alert_id ? res.data : item))
    );
  };

  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      const uiSeverity = toUiRiskLevel(alert.severity);
      const matchesSeverity =
        severityFilter === "All" || uiSeverity === severityFilter;
      const matchesModule =
        moduleFilter === "all" || alert.module === moduleFilter;
      return matchesSeverity && matchesModule;
    });
  }, [alerts, severityFilter, moduleFilter]);

  const unacknowledgedCount = alerts.filter((a) => !a.acknowledged).length;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header & Summary */}
        <Card>
          <CardContent className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">
                  <Radio className="h-3 w-3" aria-hidden="true" />
                  Persisted Alerts (6h Deduplication)
                </Badge>
                <span className="text-xs font-mono text-[#53635A]">
                  {unacknowledgedCount} unacknowledged of {alerts.length} alerts
                </span>
              </div>
              <h2 className="text-xl font-semibold text-[#123B2A]">
                Environmental Alerts Feed
              </h2>
              <p className="text-xs text-[#53635A]">
                High and Critical alerts triggered by Crop Guard and Indoor
                Guard evaluations, with cooldown duplicate suppression.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Tabs
                value={moduleFilter}
                onValueChange={(val) =>
                  setModuleFilter(val as "all" | "crop" | "indoor")
                }
              >
                <TabsList>
                  <TabsTrigger value="all">All Modules</TabsTrigger>
                  <TabsTrigger value="crop">Crop Guard</TabsTrigger>
                  <TabsTrigger value="indoor">Indoor Guard</TabsTrigger>
                </TabsList>
              </Tabs>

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
            </div>
          </CardContent>
        </Card>

        {ackError && (
          <p className="text-xs font-medium text-[#9B1C1C]">{ackError}</p>
        )}

        {/* Severity Filter Bar */}
        <div
          role="group"
          aria-label="Filter alerts by severity"
          className="flex flex-wrap items-center gap-2"
        >
          {SEVERITY_FILTERS.map((level) => {
            const count =
              level === "All"
                ? alerts.length
                : alerts.filter((a) => toUiRiskLevel(a.severity) === level)
                    .length;
            const active = severityFilter === level;

            return (
              <button
                key={level}
                type="button"
                onClick={() => setSeverityFilter(level)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-[#123B2A] text-white border-[#123B2A]"
                    : "bg-white text-[#17251D] border-[#DCE4DC] hover:bg-[#EDF5EF]"
                )}
              >
                <span>{level}</span>
                <span
                  className={cn(
                    "font-mono text-[11px] rounded-full px-1.5 py-0.5",
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[#F7F9F5] text-[#53635A]"
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {isLoading && <DashboardSkeleton rows={1} />}

        {!isLoading && fetchError && (
          <ErrorState
            title="Unable to Load Persisted Alerts"
            description={fetchError}
            onRetry={triggerRefresh}
          />
        )}

        {!isLoading && !fetchError && filteredAlerts.length === 0 && (
          <div className="space-y-4">
            <EmptyState
              title={
                alerts.length === 0
                  ? "No high or critical alerts triggered yet"
                  : "No alerts match these filters"
              }
              description={
                alerts.length === 0
                  ? "Alerts are generated automatically when Crop Guard or Indoor Guard evaluates High or Critical conditions."
                  : "Reset your severity or module filters to view all persisted alerts."
              }
            />
            <div className="flex justify-center gap-3">
              {alerts.length > 0 ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSeverityFilter("All");
                    setModuleFilter("all");
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Filters
                </Button>
              ) : (
                <>
                  <Button asChild variant="forest" size="sm">
                    <Link href="/crop-guard">Open Crop Guard</Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/indoor-guard">Open Indoor Guard</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        )}

        {!isLoading && !fetchError && filteredAlerts.length > 0 && (
          <div className="space-y-4">
            {filteredAlerts.map((alert) => {
              const uiSeverity = toUiRiskLevel(alert.severity);
              const moduleHref =
                alert.module === "crop" ? "/crop-guard" : "/indoor-guard";

              return (
                <Card
                  key={alert.alert_id}
                  className={cn(
                    "transition-opacity",
                    alert.acknowledged
                      ? "opacity-75 bg-[#F7F9F5]/70"
                      : "bg-white"
                  )}
                >
                  <CardHeader className="pb-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <RiskBadge level={uiSeverity} />
                          <Badge
                            variant={alert.module === "crop" ? "dew" : "frost"}
                          >
                            {formatCategoryLabel(alert.category)}
                          </Badge>
                          <Badge variant="demo" className="text-[11px]">
                            {alert.source}
                          </Badge>
                          {alert.acknowledged && (
                            <Badge variant="primary" className="text-[11px]">
                              Acknowledged
                            </Badge>
                          )}
                        </div>
                        <CardTitle className="text-base sm:text-lg">
                          {alert.title}
                        </CardTitle>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant={alert.acknowledged ? "outline" : "secondary"}
                          size="sm"
                          onClick={() => void handleToggleAck(alert)}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          {alert.acknowledged ? "Unmark" : "Acknowledge"}
                        </Button>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    <p className="text-sm text-[#17251D] leading-relaxed">
                      {alert.description}
                    </p>

                    <div className="rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] px-3.5 py-2.5 text-xs text-[#123B2A]">
                      <strong>Suggested step:</strong>{" "}
                      {alert.recommended_action}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#53635A]">
                      <div className="flex flex-wrap items-center gap-4">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin
                            className="h-3.5 w-3.5 text-[#238B57]"
                            aria-hidden="true"
                          />
                          {alert.location_name}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {alert.timestamp}
                        </span>
                      </div>

                      <Link
                        href={moduleHref}
                        className="inline-flex items-center gap-1 font-semibold text-[#238B57] hover:text-[#123B2A]"
                      >
                        Open{" "}
                        {alert.module === "crop"
                          ? "Crop Guard"
                          : "Indoor Guard"}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
