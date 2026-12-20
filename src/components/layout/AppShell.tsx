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
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              {children}
            </motion.div>

            {preferences.showDemoBanner && (
              <p className="mt-8 pt-4 border-t border-[#E4EBE4] flex items-center gap-1.5 text-[11px] text-[#64746B]">
                <Info className="h-3.5 w-3.5 shrink-0 text-[#238B57]" aria-hidden="true" />
                <span>
                  0–100 risk scores are rule-based indicators · Outdoor data via Open-Meteo · Indoor readings via demo/manual inputs.
                </span>
              </p>
            )}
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
