import Link from "next/link";
import { ArrowRight, FlaskConical } from "lucide-react";
import { DewGuardLogo } from "@/components/layout/DewGuardLogo";
import { InteractiveModuleCard } from "./InteractiveModuleCard";
import { InteractiveHowItWorksFlow } from "./InteractiveHowItWorksFlow";

export function LandingModulesSection() {
  return (
    <section
      id="modules"
      className="py-16 lg:py-20 bg-white border-y border-[#DCE4DC]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#123B2A]">
            Two Focused Modules
          </h2>
          <p className="mt-2 text-base text-[#53635A]">
            Separate risk logic for outdoor fields and indoor spaces.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
          <InteractiveModuleCard
            theme="crop"
            badge="Outdoor Crops"
            title="Crop Guard"
            subtitle="Overnight leaf dew and frost outlook tailored to your crop stage."
            href="/crop-guard"
            ctaLabel="Open Crop Guard"
            features={[
              { icon: "clock", label: "24-hour dew & frost risk timeline" },
              { icon: "layers", label: "Crop & growth-stage sensitivity" },
              { icon: "cloudSun", label: "Live Open-Meteo hyperlocal weather" },
            ]}
          />

          <InteractiveModuleCard
            theme="indoor"
            badge="Indoor Spaces"
            title="Indoor Guard"
            subtitle="Cold-surface condensation margins and sustained humidity tracking."
            href="/indoor-guard"
            ctaLabel="Open Indoor Guard"
            features={[
              { icon: "gauge", label: "Surface-to-dew-point margin tracking" },
              { icon: "droplets", label: "Mould-conducive humidity duration" },
              { icon: "sliders", label: "Interactive room & sensor testing" },
            ]}
          />
        </div>
      </div>
    </section>
  );
}

export function LandingHowItWorksSection() {
  return (
    <section id="how-it-works" className="py-16 lg:py-20 bg-[#F7F9F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mb-8">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#123B2A]">
            How It Works
          </h2>
          <p className="mt-2 text-base text-[#53635A]">
            Click any stage or switch flows to trace how telemetry becomes action.
          </p>
        </div>

        <InteractiveHowItWorksFlow />

        {/* Bottom CTA */}
        <div className="mt-10 rounded-2xl border border-[#DCE4DC] bg-[#123B2A] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#8EDCE6]">
              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
              <span>LIVE WEATHER · PYTHON RISK ENGINES · AWS</span>
            </div>
            <h3 className="text-lg sm:text-xl font-semibold">
              Start monitoring your crops and indoor spaces.
            </h3>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#238B57] hover:bg-[#2CA468] px-5 py-2.5 text-sm font-medium text-white transition-colors shrink-0"
          >
            Open Dashboard
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="bg-white border-t border-[#DCE4DC] py-8 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <DewGuardLogo variant="dark" href="/" showTagline />
          <p className="text-xs text-[#53635A]">
            Hyperlocal crop dew &amp; indoor condensation intelligence.
          </p>
        </div>

        <nav
          aria-label="Footer Navigation"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#53635A]"
        >
          <Link href="/" className="hover:text-[#123B2A] transition-colors">
            Home
          </Link>
          <Link
            href="/dashboard"
            className="hover:text-[#123B2A] transition-colors"
          >
            Dashboard
          </Link>
          <Link
            href="/crop-guard"
            className="hover:text-[#123B2A] transition-colors"
          >
            Crop Guard
          </Link>
          <Link
            href="/indoor-guard"
            className="hover:text-[#123B2A] transition-colors"
          >
            Indoor Guard
          </Link>
          <Link
            href="/analytics"
            className="hover:text-[#123B2A] transition-colors"
          >
            Analytics
          </Link>
          <Link
            href="/alerts"
            className="hover:text-[#123B2A] transition-colors"
          >
            Alerts
          </Link>
          <Link
            href="/profiles"
            className="hover:text-[#123B2A] transition-colors"
          >
            Profiles
          </Link>
          <Link
            href="/settings"
            className="hover:text-[#123B2A] transition-colors"
          >
            Settings
          </Link>
        </nav>
      </div>
    </footer>
  );
}
