"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X, ArrowRight } from "lucide-react";
import { DewGuardLogo } from "@/components/layout/DewGuardLogo";
import { Button } from "@/components/ui/button";

export function LandingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 h-16 bg-[#F7F9F5]/95 backdrop-blur-sm border-b border-[#DCE4DC]">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <DewGuardLogo variant="dark" href="/" />

        <nav
          aria-label="Landing Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#17251D]"
        >
          <Link
            href="#modules"
            className="hover:text-[#238B57] transition-colors whitespace-nowrap"
          >
            Modules
          </Link>
          <Link
            href="#how-it-works"
            className="hover:text-[#238B57] transition-colors whitespace-nowrap"
          >
            How It Works
          </Link>
          <Link
            href="/crop-guard"
            className="hover:text-[#238B57] transition-colors whitespace-nowrap"
          >
            Crop Guard
          </Link>
          <Link
            href="/indoor-guard"
            className="hover:text-[#238B57] transition-colors whitespace-nowrap"
          >
            Indoor Guard
          </Link>
          <Link
            href="/alerts"
            className="hover:text-[#238B57] transition-colors whitespace-nowrap"
          >
            Alerts
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <Button asChild variant="primary" size="default">
            <Link href="/dashboard">
              Explore Dashboard
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE4DC] bg-white text-[#123B2A] cursor-pointer"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-white border-b border-[#DCE4DC] px-4 py-4 space-y-3 shadow-md">
          <div className="flex flex-col space-y-2 text-sm font-medium">
            <Link
              href="#modules"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 hover:bg-[#EDF5EF]"
            >
              Modules
            </Link>
            <Link
              href="#how-it-works"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 hover:bg-[#EDF5EF]"
            >
              How It Works
            </Link>
            <Link
              href="/crop-guard"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 hover:bg-[#EDF5EF]"
            >
              Crop Guard
            </Link>
            <Link
              href="/indoor-guard"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 hover:bg-[#EDF5EF]"
            >
              Indoor Guard
            </Link>
            <Link
              href="/alerts"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 hover:bg-[#EDF5EF]"
            >
              Alerts
            </Link>
          </div>
          <Button asChild variant="primary" className="w-full">
            <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
              Explore Dashboard
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      )}
    </header>
  );
}
