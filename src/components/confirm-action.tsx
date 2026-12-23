import { CircleAlert, X } from "lucide-react"
import { type ComponentProps, type RefObject, useRef } from "react"
import { Alert } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

export function ConfirmAction({
  title,
  description,
  confirmLabel,
  keepLabel,
  error,
  fallbackFocus,
  onConfirm,
  onClose,
}: {
  title: string
  description: string
  confirmLabel: string
  keepLabel: string
  error?: string
  fallbackFocus?: RefObject<HTMLElement | null>
  onConfirm: () => void
  onClose: () => void
}) {
  const safeButton = useRef<HTMLButtonElement>(null)
  const confirmed = useRef(false)
  function dismiss() {
    confirmed.current = false
    onClose()
  }
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) dismiss()
      }}
    >
      <AlertDialogContent
        initialFocus={safeButton}
        onDismiss={dismiss}
        finalFocus={() =>
          confirmed.current && fallbackFocus?.current ? fallbackFocus.current : true
        }
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="pr-11">{title}</AlertDialogTitle>
          <AlertDialogCancel
            variant="ghost"
            size="icon"
            aria-label="Close confirmation"
            className="absolute top-2 right-2"
          >
            <X aria-hidden="true" />
          </AlertDialogCancel>
          <AlertDialogDescription className="wrap-anywhere">{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <div aria-live="polite">
          {error && (
            <Alert variant="destructive">
              <CircleAlert aria-hidden="true" />
              {error}
            </Alert>
          )}
        </div>
        <AlertDialogFooter>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              confirmed.current = true
              onConfirm()
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
          <AlertDialogCancel ref={safeButton}>{keepLabel}</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function ConfirmArtworkDeletion({
  name,
  global,
  ...props
}: Pick<ComponentProps<typeof ConfirmAction>, "fallbackFocus" | "onConfirm" | "onClose"> & {
  name: string
  global: boolean
}) {
  return (
    <ConfirmAction
      title="Delete artwork?"
      description={`Remove ${name} from ${global ? "every page" : "this page"}?`}
      confirmLabel="Delete artwork"
      keepLabel="Keep artwork"
      {...props}
    />
  )
}
