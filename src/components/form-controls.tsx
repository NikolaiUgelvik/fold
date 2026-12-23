import { CircleAlert, RotateCcw } from "lucide-react"
import {
  type ChangeEvent,
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
  useId,
  useState,
} from "react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { FieldDescription, FieldError, FieldLabel, Field as UiField } from "@/components/ui/field"
import { fieldBoxClassName, Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { initialSettings } from "@/lib/settings"
import { cn } from "@/lib/utils"

export type FieldMetadata = {
  state?: "default" | "inherited" | "custom" | "mixed"
  onReset?: () => void
}

export type FieldProps = FieldMetadata & {
  label: string
  hint?: string
  layout?: "row" | "stack"
  className?: string
}

const controlHeight = "h-11 lg:h-8"
const rowHeight = "min-h-11 lg:min-h-8"

/** The bordered box of a number or colour field. Mixed values use the sunk fill. */
function fieldBox(mixed: boolean, disabled?: boolean) {
  return cn(
    fieldBoxClassName,
    controlHeight,
    "flex min-w-0 items-center focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1 focus-within:ring-offset-background",
    mixed && "bg-background",
    disabled && "opacity-50",
  )
}

export function isChanged(state: FieldMetadata["state"]) {
  return state === "custom" || state === "mixed"
}

export function ChangedMarker({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="changed-marker"
      className={cn("size-1.5 shrink-0 rounded-full bg-mark ring-1 ring-foreground/35", className)}
    />
  )
}

export function ChangeStatus({
  label,
  state,
  onReset,
  children,
}: FieldMetadata & { label: string; children?: ReactNode }) {
  if (!isChanged(state) && !onReset) return null
  return (
    <>
      {isChanged(state) && (
        <span className="sr-only">
          {label}{" "}
          {state === "mixed" ? "changed on some selected pages" : "changed from notebook default"}
        </span>
      )}
      {onReset && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          data-slot="field-reset"
          className="size-8 gap-0.5 text-muted-foreground lg:size-6"
          aria-label={`Reset ${label} to notebook defaults`}
          title={`Reset ${label} to notebook defaults`}
          onClick={(event) => {
            const field = event.currentTarget.closest(
              "[data-slot=field], [data-slot=checkbox-field], .inspector-row",
            )
            const target = field?.querySelector<HTMLElement>(
              "select, input:not([type=hidden]), [role=checkbox], [aria-pressed]",
            )
            target?.focus()
            onReset()
          }}
        >
          {children}
          <RotateCcw aria-hidden="true" className={children ? "size-3" : "size-3.5"} />
        </Button>
      )}
    </>
  )
}

export function PropertyField({
  label,
  htmlFor,
  hint,
  layout = "row",
  className,
  state,
  onReset,
  labelAside,
  children,
}: FieldProps & {
  htmlFor: string
  labelAside?: ReactNode
  children: ReactNode
}) {
  const changed = isChanged(state)
  const stacked = layout === "stack"
  return (
    <UiField
      data-layout={layout}
      data-changed={changed || undefined}
      className={cn("grid min-w-0 content-start gap-1", className)}
    >
      <div
        className={cn(
          "flex min-w-0 gap-2",
          stacked
            ? "flex-col"
            : cn(
                rowHeight,
                "items-center max-sm:has-[select]:flex-col max-sm:has-[select]:items-stretch max-sm:has-[select]:gap-1 max-sm:has-[select]:*:w-full",
              ),
        )}
      >
        <div
          className={cn(
            "flex min-w-0 items-center gap-1.5",
            stacked ? "w-full" : "w-26 shrink-0 lg:w-(--field-label-width)",
          )}
        >
          {changed && <ChangedMarker />}
          <FieldLabel
            className={cn(
              "block min-w-0 flex-1 text-xs leading-4 [overflow-wrap:anywhere]",
              changed ? "font-semibold text-foreground" : "font-normal text-muted-foreground",
            )}
            htmlFor={htmlFor}
          >
            {label}
          </FieldLabel>
          <ChangeStatus label={label} state={state} onReset={onReset} />
          {labelAside}
        </div>
        <div className={cn("min-w-0", stacked ? "w-full" : "flex-1")}>{children}</div>
      </div>
      {hint && (
        <FieldDescription id={`${htmlFor}-hint`} className="text-xs leading-4">
          {hint}
        </FieldDescription>
      )}
    </UiField>
  )
}

/** The live region is mounted before validation runs. */
export function FieldFeedback({ id, error }: { id: string; error?: string }) {
  return (
    <div id={id} aria-live="polite">
      {error && (
        <FieldError className="mt-1 flex items-start gap-1 text-xs leading-4 wrap-anywhere">
          <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
          {error}
        </FieldError>
      )}
    </div>
  )
}

export type NumberProps = {
  label: string
  value: number | undefined
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  disabled?: boolean
  unit?: string
  className?: string
}

/** Apply valid edits to the live preview. Keep invalid drafts out of the notebook. */
function useNumberDraft({ value, min, max, step = 1, label, onChange }: NumberProps) {
  const [draft, setDraft] = useState<{
    text: string
    committed: number | undefined
    invalid?: boolean
  } | null>(null)
  const current = draft && Object.is(draft.committed, value) ? draft : null
  function valid(number: number) {
    return (
      Number.isFinite(number) &&
      number >= min &&
      number <= max &&
      (step !== 1 || Number.isInteger(number))
    )
  }
  const error = current?.invalid
    ? `${label} must be a ${step === 1 ? "whole " : ""}number from ${min} to ${max}.`
    : undefined

  return {
    displayValue: current?.text ?? value ?? "",
    error,
    handleChange({ currentTarget: input }: ChangeEvent<HTMLInputElement>) {
      const number = input.valueAsNumber
      const commit = valid(number)
      setDraft({ text: input.value, committed: commit ? number : value })
      if (commit) onChange(number)
    },
    handleBlur({ currentTarget: input }: FocusEvent<HTMLInputElement>) {
      if (input.validity.badInput || (input.value && !valid(input.valueAsNumber))) {
        setDraft({ text: input.value, committed: value, invalid: true })
      } else {
        setDraft(null)
      }
    },
  }
}

export function NumberInput({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  disabled,
  unit,
  ariaLabel,
  ariaDescribedBy,
  className,
}: NumberProps & {
  id?: string
  ariaLabel?: string
  ariaDescribedBy?: string
}) {
  const unitId = useId()
  const errorId = useId()
  const labelProps =
    value === undefined
      ? { "aria-label": `${label} (mixed values)`, placeholder: "Mixed" }
      : { "aria-label": ariaLabel }
  const { displayValue, error, handleChange, handleBlur } = useNumberDraft({
    value,
    min,
    max,
    step,
    label,
    onChange,
  })
  const describedBy = [ariaDescribedBy, unit && unitId, errorId].filter(Boolean).join(" ")

  return (
    <div className={cn("min-w-0", className)}>
      <div
        data-slot="number-input"
        className={cn(
          fieldBox(value === undefined, disabled),
          "has-aria-invalid:border-destructive",
        )}
      >
        <Input
          id={id}
          type="number"
          className="h-full border-0 [appearance:textfield] bg-transparent px-2 py-0 shadow-none focus-visible:ring-0 lg:h-full [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          value={displayValue}
          {...labelProps}
          aria-describedby={describedBy}
          aria-invalid={Boolean(error)}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onChange={handleChange}
          onBlur={handleBlur}
        />
        {unit && (
          <span id={unitId} className="shrink-0 pr-2 text-xs text-muted-foreground">
            {unit}
          </span>
        )}
      </div>
      <FieldFeedback id={errorId} error={error} />
    </div>
  )
}

export function NumberField({
  label,
  hint,
  layout,
  className,
  state,
  onReset,
  ...input
}: NumberProps & FieldProps) {
  const id = useId()
  return (
    <PropertyField
      label={label}
      htmlFor={id}
      hint={hint}
      layout={layout}
      className={className}
      state={state}
      onReset={onReset}
    >
      <NumberInput
        {...input}
        id={id}
        label={label}
        ariaDescribedBy={hint ? `${id}-hint` : undefined}
      />
    </PropertyField>
  )
}

export function ColorField({
  label,
  value,
  onChange,
  disabled,
  hint,
  layout,
  className,
  state,
  onReset,
}: FieldProps & {
  value: string | undefined
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const id = useId()
  const mixed = value === undefined
  return (
    <PropertyField
      label={label}
      htmlFor={id}
      hint={hint}
      layout={layout}
      className={className}
      state={state}
      onReset={onReset}
    >
      <div
        data-slot="color-input"
        data-mixed={mixed || undefined}
        className={cn(fieldBox(mixed, disabled), "relative gap-2 px-2")}
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 rounded-sm border border-input",
            mixed && "border-dashed bg-card",
          )}
          style={mixed ? undefined : { backgroundColor: value }}
        />
        <input
          id={id}
          data-slot="color"
          className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          type="color"
          value={value ?? initialSettings.numberColor}
          disabled={disabled}
          aria-label={mixed ? `${label} (mixed values)` : label}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none min-w-0 truncate text-base lg:text-xs",
            mixed ? "text-muted-foreground" : "uppercase",
          )}
        >
          {value ?? "Mixed"}
        </span>
      </div>
    </PropertyField>
  )
}

export function SelectControl({
  value,
  onChange,
  options,
  id,
  ariaLabel,
  ariaDescribedBy,
  className = "w-full",
  disabled = false,
  optionStyle,
}: {
  value: string | undefined
  onChange: (value: string) => void
  options: Record<string, string>
  id?: string
  ariaLabel?: string
  ariaDescribedBy?: string
  className?: string
  disabled?: boolean
  optionStyle?: (value: string) => CSSProperties
}) {
  const mixed = value === undefined
  return (
    <NativeSelect
      id={id}
      data-mixed={mixed || undefined}
      className={cn(
        fieldBoxClassName,
        controlHeight,
        "min-w-0 cursor-pointer truncate pr-7 pl-2 text-base lg:text-xs",
        "data-mixed:bg-background data-mixed:text-muted-foreground",
        className,
      )}
      value={value ?? ""}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      {mixed && (
        <NativeSelectOption value="" disabled>
          Mixed
        </NativeSelectOption>
      )}
      {Object.entries(options).map(([optionValue, label]) => (
        <NativeSelectOption
          value={optionValue}
          key={optionValue}
          style={optionStyle?.(optionValue)}
        >
          {label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  )
}

export function CheckboxField({
  checked,
  onChange,
  title,
  description,
  className,
  disabled,
  state,
  onReset,
}: {
  checked: boolean | undefined
  onChange: (checked: boolean) => void
  title: string
  description: string
  className?: string
  disabled?: boolean
} & FieldMetadata) {
  const mixed = checked === undefined
  const changed = isChanged(state)
  const descriptionId = useId()
  return (
    <UiField
      data-slot="checkbox-field"
      data-changed={changed || undefined}
      className={cn("grid min-w-0 gap-0.5", className)}
    >
      <div className={cn("flex min-w-0 items-center gap-1.5", rowHeight)}>
        <FieldLabel
          className={cn(
            "flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 py-1 text-sm font-normal text-foreground lg:min-h-8 lg:text-xs",
            disabled && "cursor-not-allowed opacity-50",
          )}
        >
          <Checkbox
            checked={checked ?? false}
            indeterminate={mixed}
            disabled={disabled}
            aria-describedby={descriptionId}
            onCheckedChange={onChange}
          />
          <span className={cn("min-w-0", changed && "font-semibold")}>
            {title}
            {mixed ? " · Mixed" : ""}
          </span>
        </FieldLabel>
        {changed && <ChangedMarker />}
        <ChangeStatus label={title} state={state} onReset={onReset} />
      </div>
      <FieldDescription id={descriptionId} className="pl-8 text-xs leading-4">
        {description}
      </FieldDescription>
    </UiField>
  )
}
