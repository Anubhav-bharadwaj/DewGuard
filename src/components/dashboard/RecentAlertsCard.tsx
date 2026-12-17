import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RiskBadge } from "./RiskBadge";
import type { EnvironmentalAlert } from "@/types";

interface RecentAlertsCardProps {
  alerts: EnvironmentalAlert[];
}

export function RecentAlertsCard({ alerts }: RecentAlertsCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle>Recent Environmental Alerts</CardTitle>
            <CardDescription>
              Latest illustrative warnings across both monitoring modules
            </CardDescription>
          </div>
          <Link
            href="/alerts"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#238B57] hover:text-[#123B2A] whitespace-nowrap"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {alerts.map((alert) => (
          <div
            key={alert.id}
            className="rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
          >
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <RiskBadge level={alert.severity} />
                <Badge
                  variant={alert.module === "crop" ? "dew" : "frost"}
                  className="text-[11px]"
                >
                  {alert.category}
                </Badge>
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#53635A]">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {alert.timestamp}
                </span>
              </div>
              <p className="text-sm font-medium text-[#17251D]">
                {alert.title}
              </p>
              <p className="text-xs text-[#53635A] leading-relaxed">
                {alert.description}
              </p>
            </div>

            <Link
              href={alert.module === "crop" ? "/crop-guard" : "/indoor-guard"}
              className="text-xs font-medium text-[#123B2A] hover:text-[#238B57] whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              Inspect module →
            </Link>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
