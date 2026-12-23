import { X } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

export function WorkspaceDialog({
  title,
  children,
  footer,
  onClose,
  className,
}: {
  title: string
  children: ReactNode
  footer?: ReactNode
  onClose: () => void
  className?: string
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={cn("workspace-dialog block p-0 text-foreground", className)}
      >
        <DialogHeader className="sticky top-0 z-10 flex h-13 flex-row items-center justify-between gap-4 border-b bg-background pr-3 pl-5">
          <DialogTitle className="truncate text-base leading-5 font-semibold">{title}</DialogTitle>
          <DialogClose
            render={<Button variant="ghost" size="icon" aria-label={`Close ${title}`} />}
          >
            <X aria-hidden="true" />
          </DialogClose>
        </DialogHeader>
        {children}
        {footer && (
          <DialogFooter className="sticky bottom-0 z-10 min-h-14 flex-wrap items-center gap-x-5 gap-y-2 border-t bg-background px-5 py-2">
            {footer}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
