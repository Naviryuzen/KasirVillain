"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"

const formFieldVariants = cva(
  "space-y-2",
  {
    variants: {
      layout: {
        default: "space-y-2",
        horizontal: "flex flex-row items-center gap-4 space-y-0",
        inline: "flex flex-wrap items-center gap-2 space-y-0",
      },
    },
    defaultVariants: {
      layout: "default",
    },
  }
)

export interface FormFieldProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof formFieldVariants> {
  label?: string
  error?: string
  required?: boolean
  description?: string
}

const FormField = React.forwardRef<HTMLDivElement, FormFieldProps>(
  ({ className, layout, label, error, required, description, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(formFieldVariants({ layout }), className)}
        {...props}
      >
        {label && (
          <Label className={cn(
            layout === "horizontal" && "min-w-[120px]",
            layout === "inline" && "min-w-[80px]"
          )}>
            {label}
            {required && <span className="text-destructive ml-1">*</span>}
          </Label>
        )}
        <div className={cn(
          "flex-1",
          layout === "horizontal" && "flex flex-col",
          layout === "inline" && "flex-1"
        )}>
          {children}
          {description && (
            <p className="text-xs text-muted-foreground mt-1">{description}</p>
          )}
          {error && (
            <p className="text-xs text-destructive mt-1">{error}</p>
          )}
        </div>
      </div>
    )
  }
)
FormField.displayName = "FormField"

const FormInput = React.forwardRef<HTMLInputElement, React.ComponentProps<typeof Input>>(
  ({ className, ...props }, ref) => {
    return (
      <Input
        ref={ref}
        className={cn(
          "transition-all-300 focus-visible:ring-2 focus-visible:ring-ring/50",
          className
        )}
        {...props}
      />
    )
  }
)
FormInput.displayName = "FormInput"

const FormSelect = React.forwardRef<
  React.ElementRef<typeof SelectTrigger>,
  React.ComponentPropsWithoutRef<typeof SelectTrigger> & {
    value?: string
    onValueChange?: (value: string) => void
    children?: React.ReactNode
  }
>(({ className, children, value, onValueChange, ...props }, ref) => {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        ref={ref}
        className={cn(
          "transition-all-300 focus-visible:ring-2 focus-visible:ring-ring/50",
          className
        )}
        {...props}
      >
        <SelectValue placeholder="Pilih opsi..." />
      </SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  )
})
FormSelect.displayName = "FormSelect"

const FormSelectItem = React.forwardRef<
  React.ElementRef<typeof SelectItem>,
  React.ComponentPropsWithoutRef<typeof SelectItem>
>(({ className, ...props }, ref) => {
  return <SelectItem ref={ref} className={cn("transition-all-300", className)} {...props} />
})
FormSelectItem.displayName = "FormSelectItem"

const FormTextarea = React.forwardRef<
  React.ElementRef<typeof Textarea>,
  React.ComponentPropsWithoutRef<typeof Textarea>
>(({ className, ...props }, ref) => {
  return (
    <Textarea
      ref={ref}
      className={cn(
        "transition-all-300 focus-visible:ring-2 focus-visible:ring-ring/50",
        className
      )}
      {...props}
    />
  )
})
FormTextarea.displayName = "FormTextarea"

export {
  FormField,
  FormInput,
  FormSelect,
  FormSelectItem,
  FormTextarea,
  formFieldVariants,
}