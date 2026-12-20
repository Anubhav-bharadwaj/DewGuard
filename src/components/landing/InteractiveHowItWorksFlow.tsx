"use client";

import { Fragment, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  BellRing,
  CloudSun,
  Cpu,
  Database,
  Home,
  ShieldCheck,
  Sprout,
  Thermometer,
} from "lucide-react";

type FlowMode = "crop" | "indoor";

interface FlowNode {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  icon: "cloud" | "sensor" | "db" | "cpu" | "shield" | "bell";
}

const FLOW_NODES: Record<FlowMode, FlowNode[]> = {
  crop: [
    {
      id: "crop-1",
      step: "01",
      title: "Weather Feed",
      subtitle: "Open-Meteo temp, RH, wind & cloud",
      icon: "cloud",
    },
    {
      id: "crop-2",
      step: "02",
      title: "AWS Backend",
      subtitle: "API Gateway, Lambda & DynamoDB",
      icon: "db",
    },
    {
      id: "crop-3",
      step: "03",
      title: "Crop Risk Engine",
      subtitle: "Scores dew spread & frost exposure",
      icon: "cpu",
    },
    {
      id: "crop-4",
      step: "04",
      title: "Field Action",
      subtitle: "SNS alerts & spray-timing advice",
      icon: "shield",
    },
  ],
  indoor: [
    {
      id: "in-1",
      step: "01",
      title: "Room Readings",
      subtitle: "Air temp, RH & cold surface probe",
      icon: "sensor",
    },
    {
      id: "in-2",
      step: "02",
      title: "AWS Backend",
      subtitle: "API Gateway, Lambda & DynamoDB",
      icon: "db",
    },
    {
      id: "in-3",
      step: "03",
      title: "Indoor Engine",
      subtitle: "Magnus dew point & >70% RH hours",
      icon: "cpu",
    },
    {
      id: "in-4",
      step: "04",
      title: "Room Action",
      subtitle: "Condensation alerts & airflow steps",
      icon: "bell",
    },
  ],
};

function NodeIcon({
  name,
  active,
  isCrop,
}: {
  name: FlowNode["icon"];
  active: boolean;
  isCrop: boolean;
}) {
  const cls = "h-5 w-5";
  const color = active ? "#FFFFFF" : isCrop ? "#123B2A" : "#144369";
  if (name === "cloud") return <CloudSun className={cls} style={{ color }} />;
  if (name === "sensor") return <Thermometer className={cls} style={{ color }} />;
  if (name === "db") return <Database className={cls} style={{ color }} />;
  if (name === "cpu") return <Cpu className={cls} style={{ color }} />;
  if (name === "bell") return <BellRing className={cls} style={{ color }} />;
  return <ShieldCheck className={cls} style={{ color }} />;
}

export function InteractiveHowItWorksFlow() {
  const [mode, setMode] = useState<FlowMode>("crop");
  const [activeIdx, setActiveIdx] = useState(0);
  const prefersReducedMotion = useReducedMotion();

  const nodes = FLOW_NODES[mode];
  const isCrop = mode === "crop";
  const accentSolid = isCrop ? "#123B2A" : "#144369";
  const accentMid = isCrop ? "#238B57" : "#2563EB";
  const accentTint = isCrop ? "#EDF5EF" : "#EFF6FC";

  return (
    <div className="space-y-6">
      {/* Clean Flow Switcher */}
      <div
        role="tablist"
        aria-label="Choose DewGuard flow"
        className="inline-flex rounded-xl border border-[#DCE4DC] bg-white p-1 shadow-2xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "crop"}
          onClick={() => {
            setMode("crop");
            setActiveIdx(0);
          }}
          className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          style={
            mode === "crop"
              ? { backgroundColor: "#123B2A", color: "#FFFFFF" }
              : { color: "#53635A" }
          }
        >
          <Sprout className="h-4 w-4" aria-hidden="true" />
          Crop Guard
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "indoor"}
          onClick={() => {
            setMode("indoor");
            setActiveIdx(0);
          }}
          className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          style={
            mode === "indoor"
              ? { backgroundColor: "#144369", color: "#FFFFFF" }
              : { color: "#53635A" }
          }
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          Indoor Guard
        </button>
      </div>

      {/* Simple Horizontal Flowchart */}
      <div className="flex flex-col md:flex-row items-stretch gap-2">
        {nodes.map((node, idx) => {
          const isActive = idx === activeIdx;
          return (
            <Fragment key={node.id}>
              <motion.button
                type="button"
                onClick={() => setActiveIdx(idx)}
                whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                className="flex-1 min-w-0 text-left rounded-2xl border bg-white p-5 transition-all cursor-pointer flex flex-col justify-between gap-3"
                style={{
                  borderColor: isActive ? accentMid : "#DCE4DC",
                  boxShadow: isActive
                    ? `0 12px 28px -12px ${
                        isCrop
                          ? "rgba(35, 139, 87, 0.28)"
                          : "rgba(20, 67, 105, 0.28)"
                      }`
                    : "0 2px 10px -4px rgba(18,59,42,0.05)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors"
                    style={{
                      backgroundColor: isActive ? accentSolid : accentTint,
                    }}
                  >
                    <NodeIcon
                      name={node.icon}
                      active={isActive}
                      isCrop={isCrop}
                    />
                  </span>
                  <span
                    className="font-mono text-xs font-semibold"
                    style={{ color: accentMid }}
                  >
                    {node.step}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-[#17251D]">
                    {node.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#53635A] leading-relaxed">
                    {node.subtitle}
                  </p>
                </div>
              </motion.button>

              {idx < nodes.length - 1 && (
                <>
                  {/* Horizontal connector on desktop */}
                  <div
                    aria-hidden="true"
                    className="hidden md:flex items-center justify-center w-8 shrink-0 px-0.5"
                  >
                    <div className="relative w-full h-0.5 bg-[#DCE4DC] rounded-full overflow-hidden">
                      {!prefersReducedMotion && (
                        <motion.span
                          className="absolute top-0 bottom-0 w-3 rounded-full"
                          style={{ backgroundColor: accentMid }}
                          animate={{ x: ["-12px", "28px"] }}
                          transition={{
                            duration: 1.3,
                            repeat: Infinity,
                            ease: "linear",
                            delay: idx * 0.25,
                          }}
                        />
                      )}
                    </div>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 -ml-1"
                      style={{ color: accentMid }}
                    />
                  </div>

                  {/* Vertical connector on mobile */}
                  <div
                    aria-hidden="true"
                    className="flex md:hidden items-center justify-center py-1"
                  >
                    <ArrowDown className="h-4 w-4" style={{ color: accentMid }} />
                  </div>
                </>
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
