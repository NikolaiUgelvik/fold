import type { ComponentProps } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Icon or text button on the Ink toolbar pill: 44 px below 64rem, 32 px from 64rem. */
export function PillButton({ className, type = "button", ...props }: ComponentProps<"button">) {
  return (
    <Button
      variant="ghost"
      type={type}
      data-slot="pill-button"
      className={cn(
        "min-w-11 px-0 text-toolbar-foreground hover:bg-toolbar-foreground/15 hover:text-toolbar-foreground focus-visible:ring-toolbar-foreground focus-visible:ring-offset-0 aria-pressed:border-toolbar-foreground aria-pressed:bg-toolbar-foreground/15 aria-pressed:text-toolbar-foreground lg:min-w-8 [&_svg:not([class*='size-'])]:size-4.5 lg:[&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  )
}

export function PillDivider() {
  return <span aria-hidden="true" className="preview-pill-divider" />
}

/**
 * Validates a "Go to page" entry.
 */
export function parsePageJump(
  input: string,
  totalPages: number,
): { page: number; error: null } | { page: null; error: string } {
  const page = Number(input)
  if (!/^\d+$/.test(input.trim()) || !Number.isSafeInteger(page) || page < 1 || page > totalPages) {
    return { page: null, error: `Page must be between 1 and ${totalPages}.` }
  }
  return { page, error: null }
}
