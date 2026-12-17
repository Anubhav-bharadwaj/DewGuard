"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, MotionConfig } from "framer-motion";
import { ArrowRight, Sprout, Home, Thermometer, Droplets } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function LandingHero() {
  return (
    <MotionConfig reducedMotion="user">
      <section className="relative pt-10 pb-14 lg:pt-14 lg:pb-20 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Copy Column (max 4 text elements) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="lg:col-span-6 space-y-6"
            >
              <Badge variant="primary" className="px-3 py-1 text-xs">
                Detect the risk. Protect the harvest.
              </Badge>

              <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#123B2A] leading-[1.08]">
                Protect What Matters. Before Risk Becomes Damage.
              </h1>

              <p className="text-base sm:text-lg text-[#53635A] leading-relaxed max-w-[54ch]">
                DewGuard pairs <strong className="font-medium text-[#17251D]">Crop Guard</strong> for outdoor dew and frost outlook with{" "}
                <strong className="font-medium text-[#17251D]">Indoor Guard</strong> for room condensation and mould-conducive conditions.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild variant="primary" size="lg">
                  <Link href="/dashboard">
                    Explore Dashboard
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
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
              <div className="relative rounded-2xl border border-[#DCE4DC] bg-white p-3 shadow-[0_12px_36px_-12px_rgba(18,59,42,0.14)]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Crop Guard Visual */}
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#123B2A]">
                    <Image
                      src="/images/crop-dew-hero.jpg"
                      alt="Morning dew droplets forming along green wheat leaves in an early dawn field"
                      fill
                      priority
                      sizes="(max-width: 640px) 100vw, 320px"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#123B2A]/85 via-[#123B2A]/15 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8EDCE6]">
                        <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
                        Crop Guard
                      </span>
                      <p className="text-sm font-medium mt-0.5">
                        Outdoor Dew &amp; Frost
                      </p>
                    </div>
                  </div>

                  {/* Indoor Guard Visual */}
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#17251D]">
                    <Image
                      src="/images/indoor-condensation-hero.jpg"
                      alt="Subtle winter condensation forming along the lower edge of a timber-framed room window"
                      fill
                      priority
                      sizes="(max-width: 640px) 100vw, 320px"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#17251D]/85 via-[#17251D]/15 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B9DDF5]">
                        <Home className="h-3.5 w-3.5" aria-hidden="true" />
                        Indoor Guard
                      </span>
                      <p className="text-sm font-medium mt-0.5">
                        Condensation &amp; Damp Risk
                      </p>
                    </div>
                  </div>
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
                    Illustrative Demo Telemetry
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
