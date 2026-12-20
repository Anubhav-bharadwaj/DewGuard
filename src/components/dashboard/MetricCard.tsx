import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  label: string;
  value: string;
  sublabel: string;
  provenance: string;
  icon: LucideIcon;
  accentClass?: string;
}

export function MetricCard({
  label,
  value,
  sublabel,
  provenance,
  icon: Icon,
  accentClass = "bg-[#EDF5EF] text-[#123B2A]",
}: MetricCardProps) {
  return (
    <Card className="transition-shadow hover:shadow-[0_6px_20px_-6px_rgba(18,59,42,0.1)]">
      <CardContent className="p-5 pt-5 sm:pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#53635A]">{label}</p>
            <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[#17251D]">
              {value}
            </p>
          </div>
          <span
            className={cn(
              "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
              accentClass
            )}
          >
            <Icon className="h-5 w-5 stroke-[1.8]" aria-hidden="true" />
          </span>
        </div>

        <div className="mt-3 pt-3 border-t border-[#EEF2EE] flex items-center justify-between gap-2 text-[11px]">
          <span className="text-[#53635A] truncate">{sublabel}</span>
          <span className="font-mono text-[#238B57] shrink-0">
            {provenance}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
