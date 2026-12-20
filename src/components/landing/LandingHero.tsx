"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, MotionConfig } from "framer-motion";
import {
  ArrowRight,
  Droplets,
  Home,
  Snowflake,
  Sprout,
  Thermometer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function LandingHero() {
  return (
    <MotionConfig reducedMotion="user">
      <section className="relative min-h-[calc(100vh-4rem)] flex items-center py-12 lg:py-16 overflow-hidden bg-[#F7F9F5]">
        {/* Full-bleed sunrise dew field background */}
        <Image
          src="/images/hero-sunrise-bg-v2.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center pointer-events-none select-none"
        />
        {/* Soft left readability wash while keeping sunrise and dew grass vivid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(95deg, rgba(247,249,245,0.88) 0%, rgba(247,249,245,0.68) 38%, rgba(247,249,245,0.18) 68%, rgba(247,249,245,0.04) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-14"
          style={{
            background:
              "linear-gradient(to bottom, rgba(247,249,245,0.55), transparent)",
          }}
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Copy Column */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="lg:col-span-6 space-y-6"
            >
              <Badge variant="primary" className="px-3 py-1 text-xs shadow-2xs">
                Detect the risk. Protect the harvest.
              </Badge>

              <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#123B2A] leading-[1.08]">
                Protect What Matters. Before Risk Becomes Damage.
              </h1>

              <p className="text-base sm:text-lg text-[#3E4E45] leading-relaxed max-w-[46ch]">
                Real-time <strong className="font-semibold text-[#123B2A]">Crop Guard</strong> dew and frost forecasts paired with{" "}
                <strong className="font-semibold text-[#123B2A]">Indoor Guard</strong> condensation monitoring.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild variant="primary" size="lg">
                  <Link href="/dashboard">
                    Explore Dashboard
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="bg-white/95 backdrop-blur-xs"
                >
                  <Link href="#how-it-works">How It Works</Link>
                </Button>
              </div>
            </motion.div>

            {/* Right Split Environmental Visual */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: "easeOut" }}
              className="lg:col-span-6"
            >
              <div className="relative rounded-2xl border border-white/80 bg-white/95 backdrop-blur-sm p-3 shadow-[0_18px_48px_-14px_rgba(18,59,42,0.24)]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Crop Guard Visual */}
                  <Link
                    href="/crop-guard"
                    className="group relative aspect-[4/3] block overflow-hidden rounded-xl bg-[#123B2A]"
                  >
                    <Image
                      src="/images/crop-dew-card-v2.jpg"
                      alt="Morning dew droplets forming along green wheat leaves at sunrise"
                      fill
                      priority
                      sizes="(max-width: 640px) 100vw, 320px"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(to top, rgba(18,59,42,0.9) 0%, rgba(18,59,42,0.3) 45%, transparent 78%)",
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-lg bg-[#123B2A]/65 text-[#B9DDF5] backdrop-blur-xs border border-white/15"
                    >
                      <Snowflake className="h-3.5 w-3.5" />
                    </span>
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8EDCE6]">
                        <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
                        Crop Guard
                      </span>
                      <p className="text-sm font-semibold mt-0.5">
                        Outdoor Dew &amp; Frost
                      </p>
                    </div>
                  </Link>

                  {/* Indoor Guard Visual */}
                  <Link
                    href="/indoor-guard"
                    className="group relative aspect-[4/3] block overflow-hidden rounded-xl bg-[#17251D]"
                  >
                    <Image
                      src="/images/indoor-condensation-card-v2.jpg"
                      alt="Condensation beaded on a window pane beside a digital indoor thermo-hygrometer"
                      fill
                      priority
                      sizes="(max-width: 640px) 100vw, 320px"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(to top, rgba(18,59,42,0.9) 0%, rgba(18,59,42,0.3) 45%, transparent 78%)",
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-lg bg-[#123B2A]/65 text-[#8EDCE6] backdrop-blur-xs border border-white/15"
                    >
                      <Droplets className="h-3.5 w-3.5" />
                    </span>
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B9DDF5]">
                        <Home className="h-3.5 w-3.5" aria-hidden="true" />
                        Indoor Guard
                      </span>
                      <p className="text-sm font-semibold mt-0.5">
                        Condensation &amp; Damp Risk
                      </p>
                    </div>
                  </Link>
                </div>

                {/* Compact Illustrative Telemetry Strip */}
                <div className="mt-3 rounded-xl bg-[#F7F9F5] border border-[#DCE4DC] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#17251D] font-mono">
                      <Thermometer className="h-3.5 w-3.5 text-[#238B57]" aria-hidden="true" />
                      6.4°C Air
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#17251D] font-mono">
                      <Droplets className="h-3.5 w-3.5 text-[#5AB8C4]" aria-hidden="true" />
                      89% RH · 4.7°C Dew Pt
                    </span>
                  </div>
                  <Badge variant="demo" className="text-[11px]">
                    Sample Snapshot
                  </Badge>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
