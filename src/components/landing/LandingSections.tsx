import Link from "next/link";
import {
  Sprout,
  Home,
  ArrowRight,
  CloudSun,
  Cpu,
  ShieldCheck,
  CheckCircle2,
  FlaskConical,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DewGuardLogo } from "@/components/layout/DewGuardLogo";

export function LandingModulesSection() {
  return (
    <section
      id="modules"
      className="py-16 lg:py-20 bg-white border-y border-[#DCE4DC]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#123B2A]">
            Two Dedicated Risk Modules. One Environmental Foundation.
          </h2>
          <p className="mt-3 text-base text-[#53635A] leading-relaxed">
            Moisture and temperature drive both agricultural weather losses and
            indoor damp problems. DewGuard keeps their risk logic and actions
            clearly separated.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Crop Guard Card */}
          <Card className="border-[#DCE4DC] bg-[#F7F9F5] flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#123B2A] text-[#B7E4C7]">
                  <Sprout className="h-5 w-5" aria-hidden="true" />
                </div>
                <Badge variant="dew">Outdoor Canopy Intelligence</Badge>
              </div>
              <CardTitle className="text-xl text-[#123B2A] pt-3">
                Crop Guard
              </CardTitle>
              <p className="text-sm text-[#53635A] leading-relaxed">
                Tracks air temperature, dew point spread, relative humidity,
                wind, and cloud cover to surface overnight dew and frost risks
                for vulnerable crop growth stages.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-sm text-[#17251D]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#238B57] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Separate dew likelihood and frost condition indicators</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#238B57] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Crop type &amp; growth-stage sensitivity context</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#238B57] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Plain-language explanations of why risk is rising</span>
                </li>
              </ul>

              <div className="pt-2">
                <Link
                  href="/crop-guard"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#123B2A] hover:text-[#238B57] transition-colors"
                >
                  Open Crop Guard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Indoor Guard Card */}
          <Card className="border-[#DCE4DC] bg-[#F7F9F5] flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#144369] text-[#B9DDF5]">
                  <Home className="h-5 w-5" aria-hidden="true" />
                </div>
                <Badge variant="frost">Room &amp; Surface Monitor</Badge>
              </div>
              <CardTitle className="text-xl text-[#123B2A] pt-3">
                Indoor Guard
              </CardTitle>
              <p className="text-sm text-[#53635A] leading-relaxed">
                Compares room temperature, relative humidity, and cold surface
                margins against estimated indoor dew point to flag condensation
                and sustained dampness.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-sm text-[#17251D]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#238B57] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Condensation margin tracking across windows &amp; exterior walls</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#238B57] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Reports mould-conducive duration rather than false mould claims</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#238B57] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Practical ventilation and moisture-control next steps</span>
                </li>
              </ul>

              <div className="pt-2">
                <Link
                  href="/indoor-guard"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#123B2A] hover:text-[#238B57] transition-colors"
                >
                  Open Indoor Guard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

export function LandingHowItWorksSection() {
  const steps = [
    {
      step: "01",
      title: "Capture Hyperlocal Inputs",
      description:
        "Gather outdoor weather telemetry (temperature, humidity, dew point, wind, cloud cover) and indoor room sensor readings with source and timestamp.",
      icon: CloudSun,
    },
    {
      step: "02",
      title: "Evaluate Physical Margins",
      description:
        "Separate risk modules inspect dew-point proximity, radiative cooling exposure, and indoor surface-to-dew-point margins without collapsing everything into one opaque number.",
      icon: Cpu,
    },
    {
      step: "03",
      title: "Deliver Explainable Actions",
      description:
        "Surface severity-ranked alerts and clear preventive guidance—like delaying foliar sprays or purge-ventilating a cold window—before damage sets in.",
      icon: ShieldCheck,
    },
  ];

  return (
    <section id="how-it-works" className="py-16 lg:py-20 bg-[#F7F9F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#123B2A]">
            How Environmental Monitoring Works
          </h2>
          <p className="mt-3 text-base text-[#53635A] leading-relaxed">
            Built to bridge raw weather numbers and practical field or building
            decisions with transparent limitations.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-[#DCE4DC] bg-white p-6 flex flex-col justify-between shadow-[0_2px_12px_-4px_rgba(18,59,42,0.05)]"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF5EF] text-[#123B2A]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#238B57]">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-[#17251D]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm text-[#53635A] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Scientific Honesty & Foundation Banner */}
        <div className="mt-10 rounded-2xl border border-[#DCE4DC] bg-[#123B2A] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#8EDCE6]">
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
              <span>TRANSPARENCY FIRST · FRONTEND FOUNDATION</span>
            </div>
            <h3 className="text-xl font-semibold">
              Every demo indicator is clearly distinguished from live telemetry.
            </h3>
            <p className="text-sm text-white/80 leading-relaxed">
              This hackathon foundation runs on illustrative mock data to validate
              workflows across Crop Guard, Indoor Guard, Alerts, and Settings
              before connecting weather APIs and the Python risk engine.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#238B57] hover:bg-[#2CA468] px-5 py-3 text-sm font-medium text-white transition-colors shrink-0"
          >
            Open Live UI Preview
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="bg-white border-t border-[#DCE4DC] py-10 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <DewGuardLogo variant="dark" href="/" showTagline />
          <p className="text-xs text-[#53635A] max-w-sm">
            Hyperlocal Crop Risk &amp; Indoor Condensation Intelligence System.
            Frontend foundation with illustrative demo datasets.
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
