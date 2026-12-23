"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import type * as React from "react"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

import { cn } from "@/lib/utils"

/** Segmented track: Sunk fill, radius 8, 2 px padding. 48 px below 64rem (44 px items), 32 px above. */
const segmentedTrackClassName =
  "inline-flex h-12 w-full items-stretch gap-0.5 rounded-lg bg-muted p-0.5 text-muted-foreground lg:h-8"

/** Segment item: the active item is Field with a soft shadow and weight 600. */
const segmentedItemClassName =
  "inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-3.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-35 lg:text-xs [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

const segmentedItemActiveClassName =
  "border-input bg-card font-semibold text-foreground shadow-segment"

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
      activateOnFocus
      data-slot="tabs-list"
      data-variant="segmented"
      className={cn("group/tabs-list", segmentedTrackClassName, className)}
      {...props}
    />
  )
}

function TabBarTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Tab>) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        segmentedItemClassName,
        "data-active:border-input data-active:bg-card data-active:font-semibold data-active:text-foreground data-active:shadow-segment",
        className,
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Panel>) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 focus-visible:-outline-offset-2", className)}
      {...props}
    />
  )
}

export type SegmentedOption<Value extends string> = {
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
    <ToggleGroup<Value>
      value={value === undefined ? [] : [value]}
      onValueChange={([next]) => {
        if (next !== undefined) onChange(next)
      }}
      disabled={disabled}
      aria-label={ariaLabel}
      data-slot="segmented-control"
      data-tone={tone}
      className={cn(segmentedTrackClassName, "min-w-0", tone === "dark" && "bg-toolbar", className)}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <ToggleGroupItem
            key={option.value}
            type="button"
            data-slot="segmented-item"
            value={option.value}
            aria-label={option.ariaLabel}
            title={option.title}
            disabled={disabled || option.disabled}
            className={cn(
              segmentedItemClassName,
              tone === "dark" &&
                "focus-visible:ring-toolbar-foreground focus-visible:ring-offset-0",
              tone === "dark" && !active && "text-toolbar-foreground hover:text-toolbar-foreground",
              active && segmentedItemActiveClassName,
              active &&
                tone === "dark" &&
                "border-toolbar-foreground bg-toolbar-foreground text-toolbar hover:text-toolbar",
              itemClassName,
            )}
          >
            {option.label}
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}

export { SegmentedControl, TabBar, TabBarTrigger, Tabs, TabsContent }
