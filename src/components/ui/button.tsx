import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#238B57] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F9F5] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-[#238B57] text-white shadow-sm hover:bg-[#1B6F45]",
        forest:
          "bg-[#123B2A] text-white shadow-sm hover:bg-[#194D37]",
        secondary:
          "bg-[#EDF5EF] text-[#123B2A] border border-[#DCE4DC] hover:bg-[#DFECE2]",
        outline:
          "border border-[#CBD7CD] bg-white text-[#17251D] hover:bg-[#F1F6F1]",
        ghost:
          "text-[#17251D] hover:bg-[#EDF5EF] hover:text-[#123B2A]",
        danger:
          "bg-[#E45B5B] text-white hover:bg-[#CC4747]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-xl px-6 text-sm",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
