"use client";

import { useRef } from "react";
import Link from "next/link";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  Clock,
  CloudSun,
  Droplets,
  Gauge,
  Home,
  Layers,
  SlidersHorizontal,
  Sprout,
  Thermometer,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICON_MAP = {
  sprout: Sprout,
  home: Home,
  clock: Clock,
  layers: Layers,
  cloudSun: CloudSun,
  thermometer: Thermometer,
  droplets: Droplets,
  gauge: Gauge,
  sliders: SlidersHorizontal,
} as const;

export type ModuleCardIconName = keyof typeof ICON_MAP;

export interface ModuleFeatureItem {
  icon: ModuleCardIconName;
  label: string;
}

export interface InteractiveModuleCardProps {
  theme: "crop" | "indoor";
  badge: string;
  title: string;
  subtitle: string;
  href: string;
  ctaLabel: string;
  features: ModuleFeatureItem[];
}

export function InteractiveModuleCard({
  theme,
  badge,
  title,
  subtitle,
  href,
  ctaLabel,
  features,
}: InteractiveModuleCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const spotX = useMotionValue(50);
  const spotY = useMotionValue(50);
  const hoverOpacity = useMotionValue(0);

  const springConfig = { stiffness: 260, damping: 22, mass: 0.6 };
  const smoothX = useSpring(pointerX, springConfig);
  const smoothY = useSpring(pointerY, springConfig);
  const smoothSpotX = useSpring(spotX, springConfig);
  const smoothSpotY = useSpring(spotY, springConfig);
  const smoothHover = useSpring(hoverOpacity, { stiffness: 220, damping: 26 });

  // Directional 3D tilt: hovering an edge/corner tilts from that direction
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [10, -10]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-10, 10]);

  const isCrop = theme === "crop";
  const sheenColor = isCrop
    ? "rgba(35, 139, 87, 0.11)"
    : "rgba(20, 67, 105, 0.11)";

  const spotlightBg = useMotionTemplate`radial-gradient(360px circle at ${smoothSpotX}% ${smoothSpotY}%, ${sheenColor}, transparent 70%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    pointerX.set(Math.max(-0.5, Math.min(0.5, relX - 0.5)));
    pointerY.set(Math.max(-0.5, Math.min(0.5, relY - 0.5)));
    spotX.set(Math.max(0, Math.min(100, relX * 100)));
    spotY.set(Math.max(0, Math.min(100, relY * 100)));
    hoverOpacity.set(1);
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
    hoverOpacity.set(0);
  };

  const HeaderIcon = isCrop ? Sprout : Home;

  return (
    <div style={{ perspective: 1100 }} className="h-full">
      <motion.div
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          prefersReducedMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }
        }
        whileHover={prefersReducedMotion ? undefined : { y: -4 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className={cn(
          "group relative h-full rounded-2xl border bg-white overflow-hidden flex flex-col justify-between shadow-[0_4px_20px_-6px_rgba(18,59,42,0.08)] transition-shadow duration-300",
          isCrop
            ? "border-[#DCE4DC] hover:border-[#238B57]/55 hover:shadow-[0_24px_48px_-16px_rgba(18,59,42,0.18)]"
            : "border-[#D6E2EC] hover:border-[#144369]/50 hover:shadow-[0_24px_48px_-16px_rgba(20,67,105,0.18)]"
        )}
      >
        {/* Cursor-following radial light sheen */}
        <motion.div
          aria-hidden="true"
          style={{
            background: spotlightBg,
            opacity: prefersReducedMotion ? 0 : smoothHover,
          }}
          className="pointer-events-none absolute inset-0 z-10"
        />

        {/* Soft Tinted Header Band */}
        <div
          className="relative px-6 pt-6 pb-5 border-b"
          style={{
            background: isCrop
              ? "linear-gradient(135deg, #EDF5EF 0%, #E7F4EC 55%, #E8F6F8 100%)"
              : "linear-gradient(135deg, #EFF6FC 0%, #E7F1FA 55%, #EDF5F9 100%)",
            borderColor: isCrop ? "#DCE4DC" : "#D6E2EC",
          }}
        >
          <div
            style={
              prefersReducedMotion ? undefined : { transform: "translateZ(18px)" }
            }
            className="relative z-10 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-xl shadow-xs"
                style={{
                  backgroundColor: isCrop ? "#123B2A" : "#144369",
                  color: isCrop ? "#B7E4C7" : "#B9DDF5",
                }}
              >
                <HeaderIcon className="h-5 w-5" aria-hidden="true" />
              </div>

              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold border bg-white/90"
                style={{
                  borderColor: isCrop ? "#B7E4C7" : "#B9DDF5",
                  color: isCrop ? "#123B2A" : "#144369",
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: isCrop ? "#238B57" : "#144369",
                  }}
                />
                {badge}
              </span>
            </div>

            <div>
              <h3 className="text-xl font-semibold tracking-tight text-[#123B2A]">
                {title}
              </h3>
              <p className="mt-1.5 text-sm text-[#53635A] leading-relaxed">
                {subtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Lower Clean White Body */}
        <div
          style={
            prefersReducedMotion ? undefined : { transform: "translateZ(12px)" }
          }
          className="relative z-10 flex-1 bg-white p-6 flex flex-col justify-between gap-6"
        >
          <ul className="space-y-3">
            {features.map((feat) => {
              const Icon = ICON_MAP[feat.icon];
              return (
                <li
                  key={feat.label}
                  className="flex items-center gap-3 text-sm text-[#17251D]"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: isCrop ? "#EDF5EF" : "#EFF6FC",
                      color: isCrop ? "#238B57" : "#144369",
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>{feat.label}</span>
                </li>
              );
            })}
          </ul>

          <Link
            href={href}
            className={cn(
              "inline-flex items-center justify-between w-full rounded-xl px-4 py-3 text-sm font-semibold border transition-colors",
              isCrop
                ? "bg-[#EDF5EF] border-[#D2E4D6] text-[#123B2A] hover:bg-[#123B2A] hover:border-[#123B2A] hover:text-white"
                : "bg-[#EFF6FC] border-[#CEE0EE] text-[#144369] hover:bg-[#144369] hover:border-[#144369] hover:text-white"
            )}
          >
            <span>{ctaLabel}</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
