"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RiskBadge } from "./RiskBadge";
import { getRiskStyles } from "@/lib/formatters";
import type { RiskIndicator } from "@/types";

interface RiskGaugeProps {
  indicator: RiskIndicator;
  subtitle?: string;
  footnote?: string;
}

export function RiskGauge({ indicator, subtitle, footnote }: RiskGaugeProps) {
  const clamped = Math.max(0, Math.min(100, indicator.score));
  const styles = getRiskStyles(indicator.level);

  // Semicircle path radius = 58, length = PI * 58 ≈ 182.2
  const arcLength = Math.PI * 58;
  const dashOffset = arcLength * (1 - clamped / 100);

  return (
    <Card className="h-full flex flex-col justify-between">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle>{indicator.label}</CardTitle>
            {subtitle && (
              <p className="text-xs text-[#53635A] mt-0.5">{subtitle}</p>
            )}
          </div>
          <RiskBadge level={indicator.level} />
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between pt-2">
        <div className="flex flex-col items-center py-2">
          <div className="relative w-44 h-24 flex items-end justify-center">
            <svg
              viewBox="0 0 140 76"
              className="w-full h-full overflow-visible"
              role="img"
              aria-label={`${indicator.label}: illustrative score ${clamped} out of 100, ${indicator.level} level`}
            >
              <path
                d="M 12 68 A 58 58 0 0 1 128 68"
                fill="none"
                stroke="#E6ECE6"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <motion.path
                d="M 12 68 A 58 58 0 0 1 128 68"
                fill="none"
                stroke={styles.strokeColor}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={arcLength}
                initial={{ strokeDashoffset: arcLength }}
                animate={{ strokeDashoffset: dashOffset }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              />
            </svg>
            <div className="absolute bottom-0 text-center">
              <span className="font-mono text-3xl font-semibold tracking-tight text-[#17251D]">
                {clamped}
              </span>
              <span className="font-mono text-xs text-[#53635A] ml-0.5">
                /100
              </span>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-2">
            <Badge variant="demo" className="text-[11px]">
              {indicator.confidence} Demo Index
            </Badge>
          </div>
        </div>

        <div className="mt-3 space-y-2 border-t border-[#EEF2EE] pt-3">
          <p className="text-xs leading-relaxed text-[#53635A]">
            {indicator.explanation}
          </p>
          {footnote && (
            <p className="text-[11px] font-medium text-[#123B2A] bg-[#F7F9F5] rounded-lg px-2.5 py-1.5 border border-[#DCE4DC]">
              {footnote}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
