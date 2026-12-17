import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#DCE4DC] bg-[#EDF5EF] text-[#123B2A]",
        primary: "border-[#238B57]/25 bg-[#B7E4C7]/55 text-[#123B2A]",
        dew: "border-[#5AB8C4]/40 bg-[#8EDCE6]/25 text-[#0F4952]",
        frost: "border-[#78B2DC]/45 bg-[#B9DDF5]/35 text-[#144369]",
        amber: "border-[#F4B942]/50 bg-[#F4B942]/20 text-[#7A5200]",
        high: "border-[#E87A30]/45 bg-[#F4B942]/30 text-[#8A3B08]",
        danger: "border-[#E45B5B]/45 bg-[#E45B5B]/15 text-[#9B1C1C]",
        demo: "border-[#CBD7CD] bg-[#F7F9F5] text-[#53635A] font-mono",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
