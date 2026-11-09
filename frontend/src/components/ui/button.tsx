import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-full text-sm font-semibold ring-offset-background transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#245C4D] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-[#245C4D] text-white hover:bg-[#173B32]",
        ink: "bg-[#17191B] text-white hover:bg-[#2F3336]",
        destructive:
          "bg-[#991B1B] text-white hover:bg-[#7F1D1D]",
        outline:
          "border border-[#E1E5E1] bg-white text-[#17191B] hover:border-[#17191B] hover:bg-[#F4F5F2]",
        secondary:
          "bg-[#F4F5F2] text-[#17191B] hover:bg-[#E1E5E1]/70",
        brandSoft:
          "bg-[#E8F2EE] text-[#173B32] hover:bg-[#d5e7df]",
        ghost: "text-[#17191B] hover:bg-[#F4F5F2]",
        link: "text-[#17191B] underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-11 px-5 py-2.5",
        sm: "min-h-9 rounded-full px-3.5 text-xs",
        lg: "min-h-12 rounded-full px-7 text-base",
        icon: "min-h-11 min-w-11 h-11 w-11 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  },
)
Button.displayName = "Button"

export { Button, buttonVariants }
