"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Sprout,
  Home,
  BarChart3,
  Bell,
  FolderKanban,
  Settings,
  Bot,
  ArrowUpRight,
  Radio,
} from "lucide-react";
import { DewGuardLogo } from "./DewGuardLogo";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Overview",
    icon: LayoutDashboard,
    description: "Unified risk summary",
  },
  {
    href: "/crop-guard",
    label: "Crop Guard",
    icon: Sprout,
    description: "Dew & frost outlook",
  },
  {
    href: "/indoor-guard",
    label: "Indoor Guard",
    icon: Home,
    description: "Condensation & moisture",
  },
  {
    href: "/analytics",
    label: "Risk Analytics",
    icon: BarChart3,
    description: "History & trends",
  },
  {
    href: "/dewbot",
    label: "DewBot",
    icon: Bot,
    description: "Voice & AI assistant",
  },
  {
    href: "/alerts",
    label: "Alerts",
    icon: Bell,
    description: "Mock notifications",
  },
  {
    href: "/profiles",
    label: "Profiles",
    icon: FolderKanban,
    description: "Farms & properties",
  },
  {
    href: "/settings",
    label: "Settings",
    icon: Settings,
    description: "Units & preferences",
  },
] as const;

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#123B2A] text-white border-r border-[#1C4F3A] z-30">
      <div className="flex h-16 items-center px-5 border-b border-white/10">
        <DewGuardLogo variant="light" href="/" />
      </div>

      <nav
        aria-label="Primary Sidebar Navigation"
        className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto"
      >
        <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-[#B7E4C7]/70">
          Monitoring Workspace
        </p>

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7E4C7]",
                isActive
                  ? "bg-[#238B57] text-white shadow-xs"
                  : "text-white/80 hover:bg-white/10 hover:text-white"
              )}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={cn(
                    "h-4.5 w-4.5 shrink-0 stroke-[1.8]",
                    isActive ? "text-white" : "text-[#B7E4C7]"
                  )}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="rounded-xl bg-white/8 border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-xs font-medium text-[#8EDCE6]">
            <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Live API Active</span>
          </span>
          <span className="text-[10px] font-mono text-white/65">AWS</span>
        </div>

        <Link
          href="/"
          className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[#B7E4C7] hover:bg-white/10 hover:text-white transition-colors"
        >
          <span>Back to Landing Page</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </aside>
  );
}
