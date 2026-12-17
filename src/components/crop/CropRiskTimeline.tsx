"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { HourlyEnvironmentalPoint } from "@/types";

interface CropRiskTimelineProps {
  data: HourlyEnvironmentalPoint[];
  plotName: string;
}

interface TimelineTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
  }>;
  label?: string;
}

function TimelineTooltip({ active, payload, label }: TimelineTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-[#DCE4DC] bg-white/95 p-3 shadow-md text-xs">
      <p className="font-mono font-semibold text-[#123B2A] mb-1.5">{label}</p>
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

export function CropRiskTimeline({ data, plotName }: CropRiskTimelineProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle>Hourly Overnight Risk Timeline</CardTitle>
            <CardDescription>
              Illustrative dew-likelihood vs. frost-condition index across 24h for{" "}
              {plotName}
            </CardDescription>
          </div>
          <Badge variant="demo" className="self-start sm:self-auto">
            Illustrative Band · 0–100
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        <div className="w-full h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 10, right: 12, left: -14, bottom: 4 }}
            >
              <defs>
                <linearGradient id="dewScoreFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#5AB8C4" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#5AB8C4" stopOpacity={0.04} />
                </linearGradient>
                <linearGradient id="frostScoreFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#144369" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#144369" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E5ECE5"
                vertical={false}
              />
              <XAxis
                dataKey="time"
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
              <Tooltip content={<TimelineTooltip />} />
              <Legend
                wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                iconType="circle"
              />
              <Area
                type="monotone"
                dataKey="dewScore"
                name="Dew Likelihood (Demo)"
                stroke="#2D96A3"
                strokeWidth={2.2}
                fill="url(#dewScoreFill)"
              />
              <Area
                type="monotone"
                dataKey="frostScore"
                name="Frost Condition (Demo)"
                stroke="#144369"
                strokeWidth={2.2}
                fill="url(#frostScoreFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
