"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { BarChart3, Clock, RefreshCw, Radio } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RiskBadge } from "@/components/dashboard/RiskBadge";
import {
  DashboardSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/state-feedback";
import { fetchRiskHistory } from "@/lib/api";
import { toUiRiskLevel } from "@/lib/risk-mappers";
import type { RiskHistoryRecordContract } from "@/types";
import { cn } from "@/lib/utils";

interface HistoryTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
  }>;
  label?: string;
}

function HistoryTooltip({ active, payload, label }: HistoryTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-[#DCE4DC] bg-white/95 p-3 shadow-md text-xs">
      <p className="font-semibold text-[#123B2A] mb-1.5">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div
            key={entry.dataKey}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-1.5 text-[#53635A]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-medium text-[#17251D]">
              {entry.value}/100
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const [moduleFilter, setModuleFilter] = useState<"all" | "crop" | "indoor">(
    "all"
  );
  const [records, setRecords] = useState<RiskHistoryRecordContract[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const requestKey = `history:${refreshNonce}`;
  const isLoading = loadedKey !== requestKey && fetchError === null;

  const triggerRefresh = useCallback(() => {
    setFetchError(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchRiskHistory().then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setRecords(res.data.records);
        setFetchError(null);
      } else {
        setRecords([]);
        setFetchError(res.error);
      }
      setLoadedKey(requestKey);
    });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const filteredRecords = useMemo(() => {
    if (moduleFilter === "all") return records;
    return records.filter((r) => r.module === moduleFilter);
  }, [records, moduleFilter]);

  const chartSeries = useMemo(() => {
    return filteredRecords
      .slice(0, 14)
      .reverse()
      .map((rec, idx) => ({
        label: `${rec.timestamp.slice(11, 16)} #${idx + 1}`,
        score: rec.score,
      }));
  }, [filteredRecords]);

  const peakCropFrost = useMemo(() => {
    const scores = records
      .filter((r) => r.risk_type === "crop_frost")
      .map((r) => r.score);
    return scores.length > 0 ? Math.max(...scores) : null;
  }, [records]);

  const peakIndoorCondensation = useMemo(() => {
    const scores = records
      .filter((r) => r.risk_type === "indoor_condensation")
      .map((r) => r.score);
    return scores.length > 0 ? Math.max(...scores) : null;
  }, [records]);

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Controls Header */}
        <Card>
          <CardContent className="p-5 sm:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">
                  <Radio className="h-3 w-3" aria-hidden="true" />
                  Persisted Risk History
                </Badge>
              </div>
              <h2 className="text-xl font-semibold text-[#123B2A]">
                Historical Trends &amp; Assessment Audit Log
              </h2>
              <p className="text-xs text-[#53635A]">
                Live risk assessments persisted from Crop Guard, Indoor Guard,
                and Overview Dashboard evaluations.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Tabs
                value={moduleFilter}
                onValueChange={(v) =>
                  setModuleFilter(v as "all" | "crop" | "indoor")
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

        {isLoading && <DashboardSkeleton rows={2} />}

        {!isLoading && fetchError && (
          <ErrorState
            title="Unable to Load Persisted Risk History"
            description={fetchError}
            onRetry={triggerRefresh}
          />
        )}

        {!isLoading && !fetchError && filteredRecords.length === 0 && (
          <div className="space-y-4">
            <EmptyState
              title="No persisted risk history yet"
              description="Run a live evaluation in Crop Guard, Indoor Guard, or the Overview Dashboard to record real assessments into the history store."
            />
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild variant="forest" size="sm">
                <Link href="/crop-guard">Evaluate in Crop Guard</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/indoor-guard">Evaluate in Indoor Guard</Link>
              </Button>
            </div>
          </div>
        )}

        {!isLoading && !fetchError && filteredRecords.length > 0 && (
          <>
            {/* Summary KPI Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-5">
                  <span className="text-xs text-[#53635A]">
                    Peak Crop Frost Index
                  </span>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#123B2A]">
                    {peakCropFrost !== null ? peakCropFrost : "—"}
                    {peakCropFrost !== null && (
                      <span className="text-xs font-normal text-[#53635A]">
                        /100
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-[11px] text-[#53635A]">
                    From persisted Crop Guard runs
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <span className="text-xs text-[#53635A]">
                    Peak Condensation Index
                  </span>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#144369]">
                    {peakIndoorCondensation !== null
                      ? peakIndoorCondensation
                      : "—"}
                    {peakIndoorCondensation !== null && (
                      <span className="text-xs font-normal text-[#53635A]">
                        /100
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-[11px] text-[#53635A]">
                    From persisted Indoor Guard runs
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <span className="text-xs text-[#53635A]">
                    Total Stored Records
                  </span>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#17251D]">
                    {records.length}
                  </p>
                  <p className="mt-1 text-[11px] text-[#53635A]">
                    Across both engines
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <span className="text-xs text-[#53635A]">
                    Filtered Entries
                  </span>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#238B57]">
                    {filteredRecords.length}
                  </p>
                  <p className="mt-1 text-[11px] text-[#53635A]">
                    Module filter: {moduleFilter}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Persisted Assessments Chart */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle>Recent Assessment Scores</CardTitle>
                    <CardDescription>
                      Latest persisted risk indices ordered chronologically
                    </CardDescription>
                  </div>
                  <BarChart3
                    className="h-4.5 w-4.5 text-[#238B57]"
                    aria-hidden="true"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="w-full h-[290px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartSeries}
                      margin={{ top: 10, right: 12, left: -14, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#E5ECE5"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#53635A" }}
                        axisLine={{ stroke: "#DCE4DC" }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fontSize: 11, fill: "#53635A" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<HistoryTooltip />} />
                      <Legend
                        wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                        iconType="circle"
                      />
                      <Bar
                        dataKey="score"
                        name="Risk Index (0–100)"
                        fill="#238B57"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Assessment History Log */}
            <Card>
              <CardHeader>
                <CardTitle>Persisted Risk History Log</CardTitle>
                <CardDescription>
                  Stored assessments with timestamp, confidence, and source
                  provenance
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {filteredRecords.map((item, idx) => (
                  <div
                    key={`${item.profile_id}-${item.timestamp}-${item.risk_type}-${idx}`}
                    className="rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <RiskBadge level={toUiRiskLevel(item.level)} />
                        <Badge
                          variant={item.module === "crop" ? "dew" : "frost"}
                        >
                          {item.risk_type.replaceAll("_", " ")}
                        </Badge>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#53635A]">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {item.timestamp}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#17251D]">
                        Profile: {item.profile_id}
                      </p>
                      <p className="text-xs text-[#53635A]">
                        Source: {item.source} · Confidence: {item.confidence}
                      </p>
                    </div>

                    <div className="flex items-baseline gap-1 font-mono shrink-0">
                      <span className="text-2xl font-semibold text-[#123B2A]">
                        {item.score}
                      </span>
                      <span className="text-xs text-[#53635A]">/100</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
