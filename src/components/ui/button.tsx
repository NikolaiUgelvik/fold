import type * as React from "react"

import { cn } from "@/lib/utils"

type ButtonVariant = "primary" | "default" | "outline" | "ghost" | "sunk" | "danger"
type ButtonSize = "default" | "sm" | "xs" | "icon" | "icon-sm" | "icon-xs"

const base =
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-transparent text-sm font-medium whitespace-nowrap transition-colors outline-none select-none lg:text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-35 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

/** Selected / pressed look: MarkSoft fill with an Ink edge (never yellow alone). */
const pressed =
  "aria-pressed:border-foreground aria-pressed:bg-accent aria-pressed:text-foreground aria-pressed:font-semibold data-[state=on]:border-foreground data-[state=on]:bg-accent data-[state=on]:text-foreground data-[state=on]:font-semibold"

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/88",
  default: "bg-primary text-primary-foreground hover:bg-primary/88",
  outline: "border-border bg-card text-foreground hover:bg-muted",
  ghost: "bg-transparent text-foreground hover:bg-muted",
  sunk: "bg-muted text-foreground hover:bg-border",
  danger: "border-border bg-card text-destructive hover:bg-destructive/8",
}

/** Desktop (64rem and up) heights follow the design. Below 64rem every control is 44 px. */
const sizes: Record<ButtonSize, string> = {
  default: "h-11 px-3 lg:h-8 has-[>svg]:px-2.5",
  sm: "h-11 px-3 lg:h-7 lg:px-2.5",
  xs: "h-11 px-2.5 lg:h-6 lg:px-2 [&_svg:not([class*='size-'])]:size-3.5",
  icon: "size-11 lg:size-8",
  "icon-sm": "size-11 lg:size-7",
  "icon-xs": "size-11 lg:size-6 [&_svg:not([class*='size-'])]:size-3.5",
}

function buttonClassName({
  variant = "default",
  size = "default",
  className,
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
} = {}) {
  return cn(base, variants[variant], sizes[size], pressed, className)
}

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: React.ComponentProps<"button"> & {
  variant?: ButtonVariant
  size?: ButtonSize
}) {
  return (
    <button
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={buttonClassName({ variant, size, className })}
      {...props}
    />
  )
}

export type { ButtonSize, ButtonVariant }
export { Button }
