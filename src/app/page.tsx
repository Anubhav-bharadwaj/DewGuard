import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { LandingHero } from "@/components/landing/LandingHero";
import {
  LandingModulesSection,
  LandingHowItWorksSection,
  LandingFooter,
} from "@/components/landing/LandingSections";

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9F5] text-[#17251D]">
      <LandingNavbar />
      <main className="flex-1">
        <LandingHero />
        <LandingModulesSection />
        <LandingHowItWorksSection />
      </main>
      <LandingFooter />
    </div>
  );
}
