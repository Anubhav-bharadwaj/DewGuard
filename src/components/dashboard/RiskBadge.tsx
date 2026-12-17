import { cn } from "@/lib/utils";
import { getRiskStyles } from "@/lib/formatters";
import type { RiskLevel } from "@/types";

interface RiskBadgeProps {
  level: RiskLevel;
  className?: string;
}

export function RiskBadge({ level, className }: RiskBadgeProps) {
  const styles = getRiskStyles(level);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles.badgeClass,
        className
      )}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full shrink-0", styles.dotClass)}
        aria-hidden="true"
      />
      <span>{level}</span>
    </span>
  );
}
