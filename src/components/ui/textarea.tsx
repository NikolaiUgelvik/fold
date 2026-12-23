import type * as React from "react"
import { fieldBoxClassName } from "@/components/ui/input"
import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        fieldBoxClassName,
        "min-h-32 w-full resize-y px-2 py-1.5 text-base placeholder:text-muted-foreground lg:text-xs",
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
