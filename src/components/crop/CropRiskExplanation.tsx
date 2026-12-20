import { AlertCircle, CheckCircle2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { RiskBadge } from "@/components/dashboard/RiskBadge";
import type { CropProfile } from "@/types";

interface CropRiskExplanationProps {
  profile: CropProfile;
}

export function CropRiskExplanation({ profile }: CropRiskExplanationProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Why Current Conditions May Create Risk */}
      <Card className="lg:col-span-7">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Key Risk Drivers</CardTitle>
              <CardDescription>
                Primary factors affecting {profile.cropType}
              </CardDescription>
            </div>
            <AlertCircle
              className="h-4.5 w-4.5 text-[#238B57] shrink-0"
              aria-hidden="true"
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-2.5">
          {profile.whyRiskFactors.map((item) => (
            <div
              key={item.factor}
              className="rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] px-4 py-3 space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[#17251D]">
                    {item.factor}
                  </span>
                  <span className="font-mono text-xs text-[#123B2A] bg-white border border-[#DCE4DC] rounded-md px-2 py-0.5">
                    {item.reading}
                  </span>
                </div>
                <RiskBadge level={item.severity} />
              </div>
              <p className="text-xs text-[#53635A]">{item.impact}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Recommended Actions */}
      <Card className="lg:col-span-5">
        <CardHeader className="pb-3">
          <CardTitle>Recommended Actions</CardTitle>
          <CardDescription>
            {profile.cropType} · {profile.growthStage}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {profile.recommendations.map((rec, index) => (
            <div
              key={index}
              className="flex items-start gap-2.5 rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-3"
            >
              <CheckCircle2
                className="h-4 w-4 text-[#238B57] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="text-xs sm:text-sm text-[#17251D] leading-snug">
                {rec}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
