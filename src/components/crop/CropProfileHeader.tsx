import { MapPin, Sprout, Calendar, Layers } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RiskBadge } from "@/components/dashboard/RiskBadge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CropProfile } from "@/types";

interface CropProfileHeaderProps {
  profiles: CropProfile[];
  selectedProfile: CropProfile;
  onSelectProfile: (id: string) => void;
}

export function CropProfileHeader({
  profiles,
  selectedProfile,
  onSelectProfile,
}: CropProfileHeaderProps) {
  return (
    <Card>
      <CardContent className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="dew">Crop Guard · Outdoor Module</Badge>
              <Badge variant="demo">{selectedProfile.dataSourceLabel}</Badge>
              <span className="text-xs font-mono text-[#53635A]">
                {selectedProfile.lastUpdated}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-semibold text-[#123B2A]">
              {selectedProfile.name}
            </h2>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#53635A]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#238B57]" aria-hidden="true" />
                {selectedProfile.region} ({selectedProfile.coordinatesLabel})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sprout className="h-3.5 w-3.5 text-[#238B57]" aria-hidden="true" />
                Crop:{" "}
                <strong className="text-[#17251D]">
                  {selectedProfile.cropType}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-[#238B57]" aria-hidden="true" />
                Stage:{" "}
                <strong className="text-[#17251D]">
                  {selectedProfile.growthStage}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#238B57]" aria-hidden="true" />
                Plot size: {selectedProfile.areaAcres} acres
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <div className="w-full sm:w-72">
              <label
                htmlFor="crop-profile-select"
                className="block text-[11px] font-medium text-[#53635A] mb-1.5"
              >
                Switch Demo Farm Plot
              </label>
              <Select
                value={selectedProfile.id}
                onValueChange={onSelectProfile}
              >
                <SelectTrigger id="crop-profile-select">
                  <SelectValue placeholder="Choose a farm plot" />
                </SelectTrigger>
                <SelectContent>
                  {profiles.map((profile) => (
                    <SelectItem key={profile.id} value={profile.id}>
                      {profile.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#53635A]">Crop sensitivity:</span>
              <RiskBadge level={selectedProfile.cropVulnerability} />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
