import Link from "next/link";
import { ArrowRight, Sprout, Home } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RiskBadge } from "./RiskBadge";
import { formatTemperature } from "@/lib/formatters";
import type { CropProfile, IndoorRoomProfile, TemperatureUnit } from "@/types";

interface CropOverviewCardProps {
  crop: CropProfile;
  unit: TemperatureUnit;
}

export function CropOverviewCard({ crop, unit }: CropOverviewCardProps) {
  return (
    <Card className="flex flex-col justify-between border-[#DCE4DC]">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#123B2A] text-[#B7E4C7]">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <CardTitle>Crop Risk Overview</CardTitle>
              <CardDescription className="text-xs mt-0.5">
                {crop.name}
              </CardDescription>
            </div>
          </div>
          <Badge variant="dew">Crop Guard</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#F7F9F5] border border-[#DCE4DC] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#53635A]">Dew Likelihood</span>
              <RiskBadge level={crop.dewRisk.level} />
            </div>
            <p className="mt-2 font-mono text-xl font-semibold text-[#17251D]">
              {crop.dewRisk.score}
              <span className="text-xs font-normal text-[#53635A]">/100</span>
            </p>
          </div>

          <div className="rounded-xl bg-[#F7F9F5] border border-[#DCE4DC] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#53635A]">Frost Condition</span>
              <RiskBadge level={crop.frostRisk.level} />
            </div>
            <p className="mt-2 font-mono text-xl font-semibold text-[#17251D]">
              {crop.frostRisk.score}
              <span className="text-xs font-normal text-[#53635A]">/100</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#53635A] bg-[#EDF5EF]/70 rounded-xl px-3.5 py-2.5">
          <span>
            Crop:{" "}
            <strong className="text-[#17251D]">
              {crop.cropType} ({crop.growthStage})
            </strong>
          </span>
          <span className="font-mono text-[#123B2A]">
            Overnight min: {formatTemperature(crop.overnightMinC, unit)}
          </span>
        </div>

        <Button asChild variant="secondary" className="w-full justify-between">
          <Link href="/crop-guard">
            <span>Inspect Crop Dew &amp; Frost Details</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

interface IndoorOverviewCardProps {
  room: IndoorRoomProfile;
  unit: TemperatureUnit;
}

export function IndoorOverviewCard({ room, unit }: IndoorOverviewCardProps) {
  return (
    <Card className="flex flex-col justify-between border-[#DCE4DC]">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#144369] text-[#B9DDF5]">
              <Home className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <CardTitle>Indoor Risk Overview</CardTitle>
              <CardDescription className="text-xs mt-0.5">
                {room.roomName}
              </CardDescription>
            </div>
          </div>
          <Badge variant="frost">Indoor Guard</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#F7F9F5] border border-[#DCE4DC] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#53635A]">Condensation</span>
              <RiskBadge level={room.condensationRisk.level} />
            </div>
            <p className="mt-2 font-mono text-xl font-semibold text-[#17251D]">
              {room.condensationRisk.score}
              <span className="text-xs font-normal text-[#53635A]">/100</span>
            </p>
          </div>

          <div className="rounded-xl bg-[#F7F9F5] border border-[#DCE4DC] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#53635A]">Mould Conditions</span>
              <RiskBadge level={room.mouldRisk.level} />
            </div>
            <p className="mt-2 font-mono text-xl font-semibold text-[#17251D]">
              {room.mouldRisk.score}
              <span className="text-xs font-normal text-[#53635A]">/100</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#53635A] bg-[#F7F9F5] border border-[#DCE4DC] rounded-xl px-3.5 py-2.5">
          <span>
            Indoor RH:{" "}
            <strong className="font-mono text-[#17251D]">
              {room.relativeHumidity}%
            </strong>
          </span>
          <span className="font-mono text-[#144369]">
            {room.surfaceTempC !== null
              ? `Surface: ${formatTemperature(room.surfaceTempC, unit)}`
              : "Surface sensor: Not measured"}
          </span>
        </div>

        <Button asChild variant="secondary" className="w-full justify-between">
          <Link href="/indoor-guard">
            <span>Inspect Indoor Moisture &amp; Actions</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
