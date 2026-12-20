"use client";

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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { IndoorRoomProfile } from "@/types";

interface IndoorRoomComparisonChartProps {
  rooms: IndoorRoomProfile[];
  activeRoomId: string;
}

interface RoomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
  }>;
  label?: string;
}

function RoomTooltip({ active, payload, label }: RoomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-[#DCE4DC] bg-white/95 p-3 shadow-md text-xs">
      <p className="font-semibold text-[#123B2A] mb-1.5">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => {
          const suffix = entry.dataKey === "humidity" ? "%" : "/100";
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

export function IndoorRoomComparisonChart({
  rooms,
  activeRoomId,
}: IndoorRoomComparisonChartProps) {
  const hasSavedRooms = rooms.some((room) => room.isSaved);
  const data = rooms.map((room) => ({
    name:
      room.id === activeRoomId
        ? `${room.roomName} (Selected)`
        : room.roomName,
    humidity: room.relativeHumidity,
    condensation: room.condensationRisk.score,
    mould: room.mouldRisk.score,
  }));

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle>Cross-Room Moisture &amp; Risk Comparison</CardTitle>
            <CardDescription>
              Comparing relative humidity, condensation score, and
              mould-conducive index across monitored rooms
            </CardDescription>
          </div>
          <Badge
            variant={hasSavedRooms ? "primary" : "demo"}
            className="self-start sm:self-auto"
          >
            {hasSavedRooms ? "Saved & Demo Rooms" : "Demo Property Comparison"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        <div className="w-full h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 10, right: 12, left: -14, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E5ECE5"
                vertical={false}
              />
              <XAxis
                dataKey="name"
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
              <Tooltip content={<RoomTooltip />} />
              <Legend
                wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                iconType="circle"
              />
              <Bar
                dataKey="humidity"
                name="Relative Humidity (%)"
                fill="#5AB8C4"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="condensation"
                name="Condensation Score (Demo)"
                fill="#144369"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="mould"
                name="Mould-Conducive Score (Demo)"
                fill="#F4B942"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
