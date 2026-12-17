"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, ArrowUpRight, FlaskConical } from "lucide-react";
import { NAV_ITEMS } from "./Sidebar";
import { DewGuardLogo } from "./DewGuardLogo";
import { cn } from "@/lib/utils";

interface MobileNavProps {
  drawerOpen: boolean;
  onCloseDrawer: () => void;
}

export function MobileNav({ drawerOpen, onCloseDrawer }: MobileNavProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Slide-out Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#17251D]/45 backdrop-blur-xs"
            onClick={onCloseDrawer}
            aria-hidden="true"
          />
          <div className="relative flex w-72 max-w-[85vw] flex-col bg-[#123B2A] text-white shadow-xl z-10">
            <div className="flex h-16 items-center justify-between px-5 border-b border-white/10">
              <DewGuardLogo variant="light" href="/" />
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav
              aria-label="Mobile Drawer Navigation"
              className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onCloseDrawer}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-[#238B57] text-white"
                        : "text-white/85 hover:bg-white/10"
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4.5 w-4.5 text-[#B7E4C7]" />
                      <span>{item.label}</span>
                    </span>
                  </Link>
                );
              })}
            </nav>

            <div className="p-4 border-t border-white/10 space-y-3">
              <div className="rounded-xl bg-white/8 p-3 text-[11px] text-white/80 flex items-start gap-2">
                <FlaskConical className="h-4 w-4 text-[#8EDCE6] shrink-0 mt-0.5" />
                <span>
                  Demo mode active. Readings and risk scores are illustrative
                  samples.
                </span>
              </div>
              <Link
                href="/"
                onClick={onCloseDrawer}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[#B7E4C7] hover:bg-white/10"
              >
                <span>Back to Landing Page</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Tab Bar on Mobile/Tablet (max 5 core routes) */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="fixed bottom-0 inset-x-0 z-20 lg:hidden bg-white/95 backdrop-blur-sm border-t border-[#DCE4DC] px-2 py-1.5 flex items-center justify-around"
      >
        {NAV_ITEMS.filter((item) =>
          ["/dashboard", "/crop-guard", "/indoor-guard", "/analytics", "/alerts"].includes(
            item.href
          )
        ).map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const shortLabel =
            item.label === "Crop Guard"
              ? "Crop"
              : item.label === "Indoor Guard"
              ? "Indoor"
              : item.label === "Risk Analytics"
              ? "Analytics"
              : item.label;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1.5 min-w-[56px] text-[11px] font-medium transition-colors",
                isActive
                  ? "text-[#123B2A] bg-[#EDF5EF]"
                  : "text-[#53635A] hover:text-[#17251D]"
              )}
            >
              <Icon
                className={cn(
                  "h-4.5 w-4.5",
                  isActive ? "text-[#238B57]" : "text-[#53635A]"
                )}
                aria-hidden="true"
              />
              <span>{shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
