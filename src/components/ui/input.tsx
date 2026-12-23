import { Input as InputPrimitive } from "@base-ui/react/input"
import type * as React from "react"

import { cn } from "@/lib/utils"

/** Field look shared by inputs, selects and composite fields (Field fill, Line border, radius 6). */
const fieldBoxClassName =
  "rounded-md border border-input bg-card text-foreground shadow-none transition-input outline-none focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        fieldBoxClassName,
        "h-11 w-full min-w-0 px-2 py-1 text-base lg:h-8 lg:text-xs",
        "selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground",
        "file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        className,
      )}
      {...props}
    />
  )
}

export { fieldBoxClassName, Input }
