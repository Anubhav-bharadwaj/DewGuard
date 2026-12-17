import { AlertCircle, CheckCircle2, Info } from "lucide-react";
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
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Why Current Conditions May Create Risk</CardTitle>
              <CardDescription>
                Illustrative breakdown of atmospheric and canopy factors for{" "}
                {profile.cropType}
              </CardDescription>
            </div>
            <AlertCircle
              className="h-5 w-5 text-[#238B57] shrink-0"
              aria-hidden="true"
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {profile.whyRiskFactors.map((item) => (
            <div
              key={item.factor}
              className="rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-4 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#17251D]">
                    {item.factor}
                  </span>
                  <span className="font-mono text-xs text-[#123B2A] bg-white border border-[#DCE4DC] rounded-md px-2 py-0.5">
                    {item.reading}
                  </span>
                </div>
                <RiskBadge level={item.severity} />
              </div>
              <p className="text-xs text-[#53635A] leading-relaxed">
                {item.impact}
              </p>
            </div>
          ))}

          <div className="rounded-xl bg-[#EDF5EF] border border-[#238B57]/20 p-3.5 flex items-start gap-2.5 text-xs text-[#123B2A]">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#238B57]" aria-hidden="true" />
            <span>
              <strong>Measurement transparency:</strong>{" "}
              {profile.vulnerabilityNote}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Contextual Preventive Recommendations */}
      <Card className="lg:col-span-5 flex flex-col justify-between">
        <div>
          <CardHeader>
            <CardTitle>Illustrative Field Actions</CardTitle>
            <CardDescription>
              Practical steps tailored to {profile.cropType} ({profile.growthStage})
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {profile.recommendations.map((rec, index) => (
              <div
                key={index}
                className="flex items-start gap-3 rounded-xl border border-[#DCE4DC] bg-white p-3.5"
              >
                <CheckCircle2
                  className="h-4 w-4 text-[#238B57] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-sm text-[#17251D] leading-relaxed">{rec}</p>
              </div>
            ))}
          </CardContent>
        </div>

        <div className="px-6 pb-6 pt-2">
          <div className="rounded-xl bg-[#F7F9F5] border border-[#DCE4DC] p-3.5 text-xs text-[#53635A] leading-relaxed">
            <strong className="text-[#17251D]">Note on Demo Risk Bands:</strong>{" "}
            Scores (0–100) are illustrative interface indicators, not validated
            agronomic probabilities. Future backend phases will connect Open-Meteo
            forecasts and Python evaluation logic.
          </div>
        </div>
      </Card>
    </div>
  );
}
