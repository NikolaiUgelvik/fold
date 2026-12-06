import * as TabsPrimitive from "@radix-ui/react-tabs"
import type * as React from "react"

import { cn } from "@/lib/utils"

/** Segmented track: Sunk fill, radius 8, 2 px padding. 48 px below 64rem (44 px items), 32 px above. */
const segmentedTrackClassName =
  "inline-flex h-12 w-full items-stretch gap-0.5 rounded-lg bg-muted p-0.5 text-muted-foreground lg:h-8"

/** Segment item: the active item is Field with a soft shadow and weight 600. */
const segmentedItemClassName =
  "inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md px-3.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-35 lg:text-xs [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

const segmentedItemActiveClassName = "bg-card font-semibold text-foreground shadow-segment"

function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      orientation="horizontal"
      className={cn("group/tabs flex flex-col gap-2", className)}
      {...props}
    />
  )
}

function TabBar({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant="segmented"
      className={cn("group/tabs-list", segmentedTrackClassName, className)}
      {...props}
    />
  )
}

function TabBarTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        segmentedItemClassName,
        "data-[state=active]:bg-card data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-segment",
        className,
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  )
}

type SegmentedOption<Value extends string> = {
  value: Value
  label: React.ReactNode
  /** Accessible name when the label is an icon or abbreviated. */
  ariaLabel?: string
  title?: string
  disabled?: boolean
}

/**
 * Segmented control for a choice that is not a tab (view switch, Sudoku difficulty).
 * Renders a group of toggle buttons with aria-pressed. `tone="dark"` is for use on the mat.
 */
function SegmentedControl<Value extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  className,
  itemClassName,
  tone = "light",
  disabled,
}: {
  value: Value | undefined
  onChange: (value: Value) => void
  options: readonly SegmentedOption<Value>[]
  ariaLabel: string
  className?: string
  itemClassName?: string
  tone?: "light" | "dark"
  disabled?: boolean
}) {
  return (
    <fieldset
      aria-label={ariaLabel}
      data-slot="segmented-control"
      data-tone={tone}
      className={cn(
        segmentedTrackClassName,
        "min-w-0",
        tone === "dark" && "bg-white/12",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            data-slot="segmented-item"
            data-state={active ? "active" : "inactive"}
            aria-pressed={active}
            aria-label={option.ariaLabel}
            title={option.title}
            disabled={disabled || option.disabled}
            className={cn(
              segmentedItemClassName,
              tone === "dark" && "focus-visible:ring-white focus-visible:ring-offset-0",
              tone === "dark" && !active && "text-primary-foreground hover:text-primary-foreground",
              active && segmentedItemActiveClassName,
              itemClassName,
            )}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        )
      })}
    </fieldset>
  )
}

export { SegmentedControl, type SegmentedOption, TabBar, TabBarTrigger, Tabs, TabsContent }
