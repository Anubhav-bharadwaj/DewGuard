import { ShieldCheck, ChevronDown, Info } from "lucide-react";
import { Card } from "@/components/ui/card";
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
    <Card className="overflow-hidden">
      <details className="group">
        <summary className="list-none cursor-pointer px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F7F9F5] transition-colors">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck
              className="h-4 w-4 text-[#238B57] shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs font-semibold text-[#123B2A]">
              Data Provenance &amp; Notes
            </span>
            <span className="text-xs text-[#53635A] truncate">
              · {sourceLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="primary" className="text-[11px]">
              {dataQualityLabel}
            </Badge>
            <Badge variant="demo" className="text-[11px]">
              {confidenceLabel}
            </Badge>
            <ChevronDown
              className="h-4 w-4 text-[#53635A] transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </div>
        </summary>

        <div className="px-5 pb-4 pt-2 border-t border-[#EEF2EE] space-y-2.5 text-xs">
          <p className="text-[#53635A]">
            Snapshot: <span className="font-mono text-[#17251D]">{timestamp}</span>
          </p>
          <ul className="space-y-1.5">
            {limitations.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-[#53635A]"
              >
                <Info
                  className="h-3.5 w-3.5 text-[#238B57] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </Card>
  );
}
