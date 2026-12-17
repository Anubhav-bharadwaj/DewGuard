"use client";

import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { convertTemperature } from "@/lib/formatters";
import type { HourlyEnvironmentalPoint, TemperatureUnit } from "@/types";

interface EnvironmentalChartProps {
  title: string;
  description: string;
  data: HourlyEnvironmentalPoint[];
  unit: TemperatureUnit;
  provenanceLabel?: string;
  height?: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
  }>;
  label?: string;
  unit: TemperatureUnit;
}

function ChartTooltip({ active, payload, label, unit }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-[#DCE4DC] bg-white/95 p-3 shadow-md text-xs">
      <p className="font-mono font-semibold text-[#123B2A] mb-1.5">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => {
          const isHumidity = entry.dataKey === "humidity";
          const suffix = isHumidity ? "%" : `°${unit}`;
          return (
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
                {entry.value}
                {suffix}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EnvironmentalChart({
  title,
  description,
  data,
  unit,
  provenanceLabel = "Demo 24h Curve",
  height = 300,
}: EnvironmentalChartProps) {
  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-60 rounded-xl border border-dashed border-[#CBD7CD] bg-[#F7F9F5] flex items-center justify-center text-sm text-[#53635A]">
            No environmental series data available for this demo profile.
          </div>
        </CardContent>
      </Card>
    );
  }

  const chartData = data.map((point) => ({
    time: point.time,
    temperature: convertTemperature(point.temperatureC, unit),
    dewPoint: convertTemperature(point.dewPointC, unit),
    humidity: point.humidity,
  }));

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <Badge variant="demo" className="self-start sm:self-auto">
            {provenanceLabel}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div style={{ width: "100%", height }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
            >
              <defs>
                <linearGradient id="humidityFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8EDCE6" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#8EDCE6" stopOpacity={0.03} />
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
                yAxisId="temp"
                tick={{ fontSize: 11, fill: "#53635A" }}
                axisLine={false}
                tickLine={false}
                unit={`°${unit}`}
              />
              <YAxis
                yAxisId="humidity"
                orientation="right"
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: "#53635A" }}
                axisLine={false}
                tickLine={false}
                unit="%"
              />
              <Tooltip content={<ChartTooltip unit={unit} />} />
              <Legend
                wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                iconType="circle"
              />
              <Area
                yAxisId="humidity"
                type="monotone"
                dataKey="humidity"
                name="Relative Humidity"
                stroke="#5AB8C4"
                strokeWidth={1.75}
                fill="url(#humidityFill)"
              />
              <Line
                yAxisId="temp"
                type="monotone"
                dataKey="temperature"
                name={`Air Temp (°${unit})`}
                stroke="#123B2A"
                strokeWidth={2.5}
                dot={{ r: 2.5, fill: "#123B2A" }}
                activeDot={{ r: 5 }}
              />
              <Line
                yAxisId="temp"
                type="monotone"
                dataKey="dewPoint"
                name={`Dew Point (°${unit})`}
                stroke="#238B57"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                activeDot={{ r: 4 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
