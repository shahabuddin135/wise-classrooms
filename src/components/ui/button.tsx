import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        // Filled — primary action, soft Google elevation
        default: "bg-primary text-primary-foreground shadow-elev1 hover:shadow-elev2 hover:brightness-105",
        accent: "bg-primary text-primary-foreground shadow-elev1 hover:shadow-elev2 hover:brightness-105",
        // Tonal — secondary emphasis
        tonal: "bg-primary-soft text-primary hover:brightness-[0.97]",
        // Outlined
        outline: "border border-input bg-card text-foreground hover:bg-muted",
        // Text
        ghost: "text-foreground hover:bg-muted",
        danger: "bg-danger text-danger-foreground shadow-elev1 hover:shadow-elev2 hover:brightness-105",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-6",
        sm: "h-9 px-4 text-sm",
        lg: "h-12 px-8 text-base",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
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
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
