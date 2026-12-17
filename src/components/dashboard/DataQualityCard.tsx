import { ShieldCheck, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface DataQualityCardProps {
  sourceLabel: string;
  timestamp: string;
  confidenceLabel: string;
  dataQualityLabel: string;
  limitations: string[];
}

export function DataQualityCard({
  sourceLabel,
  timestamp,
  confidenceLabel,
  dataQualityLabel,
  limitations,
}: DataQualityCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="h-4.5 w-4.5 text-[#238B57]"
              aria-hidden="true"
            />
            <CardTitle>Confidence, Data Quality &amp; Limitations</CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">{dataQualityLabel}</Badge>
            <Badge variant="demo">Confidence: {confidenceLabel}</Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-3">
            <span className="text-[#53635A] block">Data Provenance</span>
            <span className="font-medium text-[#17251D] mt-0.5 block">
              {sourceLabel}
            </span>
          </div>
          <div className="rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-3">
            <span className="text-[#53635A] block">Snapshot Timestamp</span>
            <span className="font-mono font-medium text-[#17251D] mt-0.5 block">
              {timestamp}
            </span>
          </div>
        </div>

        <ul className="space-y-2">
          {limitations.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2 text-xs text-[#53635A] leading-relaxed"
            >
              <Info
                className="h-3.5 w-3.5 text-[#238B57] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
