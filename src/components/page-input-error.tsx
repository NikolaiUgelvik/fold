import { CircleAlert } from "lucide-react"
import { useLayoutEffect, useRef } from "react"
import { Alert } from "@/components/ui/alert"
import { FieldError } from "@/components/ui/field"

/** Both page commands have one field. Its error doubles as the linked summary after submit. */
export function PageInputError({
  inputId,
  message,
  submitted,
  className,
}: {
  inputId: string
  message: string | null
  submitted: boolean
  className?: string
}) {
  const summary = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (submitted) summary.current?.focus()
  }, [submitted])

  const errorId = `${inputId}-error`
  return (
    <div className={className}>
      <div aria-live="polite">
        {message && !submitted && (
          <FieldError id={errorId} className="flex items-start gap-1 text-xs wrap-anywhere">
            <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
            {message}
          </FieldError>
        )}
      </div>
      {message && submitted && (
        <Alert
          ref={summary}
          role="group"
          tabIndex={-1}
          variant="destructive"
          aria-labelledby={errorId}
          className="flex items-start gap-1 p-1 text-xs focus:outline-2 focus:outline-ring"
        >
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          <a
            id={errorId}
            className="flex min-h-6 items-center wrap-anywhere underline"
            href={`#${inputId}`}
            onClick={(event) => {
              event.preventDefault()
              document.getElementById(inputId)?.focus()
            }}
          >
            {message}
          </a>
        </Alert>
      )}
    </div>
  )
}
