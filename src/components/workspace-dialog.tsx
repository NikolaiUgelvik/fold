import { X } from "lucide-react"
import { type ReactNode, useId, useLayoutEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function WorkspaceDialog({
  title,
  children,
  footer,
  onClose,
  className = "",
}: {
  title: string
  children: ReactNode
  /** Optional footer slot: a 56 px bar under the body that stays visible while the body scrolls. */
  footer?: ReactNode
  onClose: () => void
  className?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useLayoutEffect(() => {
    const element = dialog.current
    const opener = document.activeElement
    element?.showModal()
    return () => {
      element?.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={cn("workspace-dialog", className)}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div
        data-slot="dialog-header"
        className="sticky top-0 z-10 flex h-13 items-center justify-between gap-4 border-b bg-background pr-3 pl-5"
      >
        <h2 id={titleId} className="truncate text-base leading-5 font-semibold">
          {title}
        </h2>
        <Button variant="ghost" size="icon" aria-label={`Close ${title}`} onClick={onClose}>
          <X />
        </Button>
      </div>
      {children}
      {footer && (
        <div
          data-slot="dialog-footer"
          className="sticky bottom-0 z-10 flex min-h-14 flex-wrap items-center gap-x-5 gap-y-2 border-t bg-background px-5 py-2"
        >
          {footer}
        </div>
      )}
    </dialog>
  )
}
