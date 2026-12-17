import Link from "next/link";
import { Droplets, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

interface DewGuardLogoProps {
  variant?: "light" | "dark";
  href?: string;
  showTagline?: boolean;
  className?: string;
}

export function DewGuardLogo({
  variant = "dark",
  href = "/",
  showTagline = false,
  className,
}: DewGuardLogoProps) {
  const isLight = variant === "light";

  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#238B57] rounded-xl",
        className
      )}
    >
      <span
        className={cn(
          "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-150 group-hover:scale-[1.03]",
          isLight
            ? "bg-[#238B57] text-white shadow-sm"
            : "bg-[#123B2A] text-white shadow-sm"
        )}
      >
        <Shield className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
        <Droplets
          className="h-3 w-3 stroke-[2.25] text-[#8EDCE6] absolute"
          aria-hidden="true"
        />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "text-base font-semibold tracking-tight",
            isLight ? "text-white" : "text-[#123B2A]"
          )}
        >
          DewGuard
        </span>
        {showTagline && (
          <span
            className={cn(
              "text-[11px] mt-0.5 font-medium",
              isLight ? "text-[#B7E4C7]" : "text-[#53635A]"
            )}
          >
            Detect the risk. Protect the harvest.
          </span>
        )}
      </span>
    </Link>
  );
}
