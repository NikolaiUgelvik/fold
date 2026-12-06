import type { ComponentProps } from "react"

import { cn } from "@/lib/utils"

/** Icon or text button on the Ink toolbar pill: 44 px below 64rem, 32 px from 64rem. */
export function PillButton({ className, type = "button", ...props }: ComponentProps<"button">) {
  return (
    <button
      type={type}
      data-slot="pill-button"
      className={cn(
        "inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-md border border-transparent text-sm font-medium whitespace-nowrap text-primary-foreground transition-colors outline-none select-none hover:bg-white/12 focus-visible:ring-2 focus-visible:ring-white disabled:pointer-events-none disabled:opacity-35 aria-pressed:border-white aria-pressed:bg-white/12 aria-pressed:font-semibold lg:h-8 lg:min-w-8 lg:text-xs [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5 lg:[&_svg:not([class*='size-'])]:size-4",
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
    return { page: null, error: `Enter a page from 1 to ${totalPages}.` }
  }
  return { page, error: null }
}
