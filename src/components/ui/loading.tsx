"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const loadingVariants = cva(
  "inline-flex items-center justify-center",
  {
    variants: {
      size: {
        default: "h-8 w-8",
        sm: "h-6 w-6",
        lg: "h-12 w-12",
        xl: "h-16 w-16",
      },
      variant: {
        default: "text-primary",
        secondary: "text-secondary",
        destructive: "text-destructive",
        success: "text-success",
        warning: "text-warning",
        info: "text-info",
        gradient: "bg-gradient-to-r from-primary to-primary/80 text-transparent bg-clip-text",
      },
    },
    defaultVariants: {
      size: "default",
      variant: "default",
    },
  }
)

export interface LoadingProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof loadingVariants> {
  showText?: boolean
  text?: string
  asChild?: boolean
}

const Loading = React.forwardRef<HTMLDivElement, LoadingProps>(
  ({ className, size, variant, showText = false, text = "Loading...", children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn("flex items-center gap-2", className)}
        {...props}
      >
        <div
          className={cn(
            loadingVariants({ size, variant }),
            "animate-spin"
          )}
        >
          <svg
            className="h-full w-full"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            ></path>
          </svg>
        </div>
        {showText && (
          <span className={cn("text-sm", variant === "gradient" && "bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent")}>
            {text}
          </span>
        )}
        {children}
      </div>
    )
  }
)
Loading.displayName = "Loading"

// Pulse loading component for skeleton screens
const PulseLoading = React.forwardRef<HTMLDivElement, LoadingProps>(
  ({ className, size, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "animate-pulse rounded-md bg-muted",
          size === "default" && "h-8 w-8",
          size === "sm" && "h-6 w-6",
          size === "lg" && "h-12 w-12",
          size === "xl" && "h-16 w-16",
          className
        )}
        {...props}
      />
    )
  }
)
PulseLoading.displayName = "PulseLoading"

// Dots loading component
const DotsLoading = React.forwardRef<HTMLDivElement, LoadingProps>(
  ({ className, size, showText = false, text = "Loading...", ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn("flex items-center gap-1", className)}
        {...props}
      >
        <div className={cn(
          "rounded-full bg-current animate-bounce",
          size === "default" && "h-2 w-2",
          size === "sm" && "h-1.5 w-1.5",
          size === "lg" && "h-3 w-3",
          size === "xl" && "h-4 w-4",
          "animation-delay-0"
        )}></div>
        <div className={cn(
          "rounded-full bg-current animate-bounce",
          size === "default" && "h-2 w-2",
          size === "sm" && "h-1.5 w-1.5",
          size === "lg" && "h-3 w-3",
          size === "xl" && "h-4 w-4",
          "animation-delay-150"
        )}></div>
        <div className={cn(
          "rounded-full bg-current animate-bounce",
          size === "default" && "h-2 w-2",
          size === "sm" && "h-1.5 w-1.5",
          size === "lg" && "h-3 w-3",
          size === "xl" && "h-4 w-4",
          "animation-delay-300"
        )}></div>
        {showText && (
          <span className="text-sm ml-2">{text}</span>
        )}
      </div>
    )
  }
)
DotsLoading.displayName = "DotsLoading"

// Progress bar component
const ProgressBar = React.forwardRef<HTMLDivElement, {
  value?: number
  max?: number
  className?: string
  variant?: VariantProps<typeof loadingVariants>["variant"]
  size?: VariantProps<typeof loadingVariants>["size"]
}>(({ value = 0, max = 100, className, variant, size, ...props }, ref) => {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100)
  
  return (
    <div
      ref={ref}
      className={cn(
        "w-full bg-muted rounded-full overflow-hidden",
        size === "default" && "h-2",
        size === "sm" && "h-1",
        size === "lg" && "h-3",
        size === "xl" && "h-4",
        className
      )}
      {...props}
    >
      <div
        className={cn(
          "h-full transition-all-300 ease-out",
          variant === "default" && "bg-primary",
          variant === "secondary" && "bg-secondary",
          variant === "destructive" && "bg-destructive",
          variant === "success" && "bg-success",
          variant === "warning" && "bg-warning",
          variant === "info" && "bg-info",
          variant === "gradient" && "bg-gradient-to-r from-primary to-primary/80"
        )}
        style={{ width: `${percentage}%` }}
      />
    </div>
  )
})
ProgressBar.displayName = "ProgressBar"

export { Loading, PulseLoading, DotsLoading, ProgressBar, loadingVariants }