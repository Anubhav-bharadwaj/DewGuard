"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Menu, Radio } from "lucide-react";
import { DewGuardLogo } from "./DewGuardLogo";
import { Badge } from "@/components/ui/badge";
import { usePreferences } from "@/hooks/usePreferences";
import { getConfiguredBackendBaseUrl } from "@/lib/api";
import { cn } from "@/lib/utils";

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": {
    title: "Environmental Overview",
    subtitle: "Live Open-Meteo & Python Risk Engine Telemetry",
  },
  "/crop-guard": {
    title: "Crop Guard",
    subtitle: "Live Open-Meteo Forecast + Python Crop Risk Engine",
  },
  "/indoor-guard": {
    title: "Indoor Guard",
    subtitle: "Python Indoor Condensation & Mould-Conducive Engine",
  },
  "/analytics": {
    title: "Risk Analytics",
    subtitle: "Historical trends, trajectories & assessment log",
  },
  "/profiles": {
    title: "Farm & Property Profiles",
    subtitle: "Manage Crop Guard plots and Indoor Guard rooms",
  },
  "/alerts": {
    title: "Environmental Alerts",
    subtitle: "Severity-ranked notifications across Crop Guard & Indoor Guard",
  },
  "/settings": {
    title: "Preferences & Settings",
    subtitle: "Profile, units, location defaults, and notification rules",
  },
  "/dewbot": {
    title: "DewBot",
    subtitle: "Voice-enabled environmental assistant grounded in live DewGuard data",
  },
};

interface TopNavProps {
  onOpenMobileMenu: () => void;
}

export function TopNav({ onOpenMobileMenu }: TopNavProps) {
  const pathname = usePathname();
  const { preferences, setTemperatureUnit } = usePreferences();

  const meta = PAGE_TITLES[pathname] ?? {
    title: "DewGuard Workspace",
    subtitle: "Environmental Risk Intelligence",
  };

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-sm border-b border-[#DCE4DC] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] text-[#123B2A] hover:bg-[#EDF5EF] cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="lg:hidden">
          <DewGuardLogo variant="dark" href="/" />
        </div>

        <div className="hidden lg:block min-w-0">
          <h1 className="text-base font-semibold text-[#17251D] truncate">
            {meta.title}
          </h1>
          <p className="text-xs text-[#53635A] truncate">{meta.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <Badge variant="primary" className="hidden sm:inline-flex">
          <Radio className="h-3 w-3 text-[#238B57]" aria-hidden="true" />
          {getConfiguredBackendBaseUrl()
            ? "Live API Connected"
            : "Live Python Bridge"}
        </Badge>

        <div
          role="group"
          aria-label="Temperature unit toggle"
          className="inline-flex items-center rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-0.5"
        >
          <button
            type="button"
            onClick={() => setTemperatureUnit("C")}
            className={cn(
              "px-2.5 py-1 text-xs font-mono font-medium rounded-lg transition-colors cursor-pointer",
              preferences.temperatureUnit === "C"
                ? "bg-[#123B2A] text-white"
                : "text-[#53635A] hover:text-[#17251D]"
            )}
          >
            °C
          </button>
          <button
            type="button"
            onClick={() => setTemperatureUnit("F")}
            className={cn(
              "px-2.5 py-1 text-xs font-mono font-medium rounded-lg transition-colors cursor-pointer",
              preferences.temperatureUnit === "F"
                ? "bg-[#123B2A] text-white"
                : "text-[#53635A] hover:text-[#17251D]"
            )}
          >
            °F
          </button>
        </div>

        <Link
          href="/alerts"
          aria-label="View environmental alerts"
          className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] text-[#17251D] hover:bg-[#EDF5EF] transition-colors"
        >
          <Bell className="h-4.5 w-4.5" aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
