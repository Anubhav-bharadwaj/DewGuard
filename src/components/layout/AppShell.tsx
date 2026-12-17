"use client";

import React, { useState } from "react";
import { motion, MotionConfig } from "framer-motion";
import { Info } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { TopNav } from "./TopNav";
import { MobileNav } from "./MobileNav";
import { usePreferences } from "@/hooks/usePreferences";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { preferences } = usePreferences();

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F7F9F5] text-[#17251D] flex">
        <Sidebar />

        <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
          <TopNav onOpenMobileMenu={() => setDrawerOpen(true)} />

          <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10 max-w-[1400px] w-full mx-auto">
            {preferences.showDemoBanner && (
              <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-[#8EDCE6]/60 bg-[#EDF5EF] px-4 py-3 text-xs text-[#17251D]">
                <div className="flex items-start sm:items-center gap-2.5">
                  <Info
                    className="h-4 w-4 shrink-0 text-[#238B57] mt-0.5 sm:mt-0"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-semibold text-[#123B2A]">
                      Scientific Transparency:
                    </strong>{" "}
                    Outdoor weather uses live Open-Meteo forecasts and both risk
                    engines execute in Python; 0–100 risk scores are rule-based
                    indicators, not calibrated probabilities.
                  </span>
                </div>
              </div>
            )}

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              {children}
            </motion.div>
          </main>
        </div>

        <MobileNav
          drawerOpen={drawerOpen}
          onCloseDrawer={() => setDrawerOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
