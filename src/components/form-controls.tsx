import { CircleHelp, RotateCcw } from "lucide-react"
import {
  type ChangeEvent,
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
  useId,
  useState,
} from "react"

import { fieldBoxClassName } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export type FieldMetadata = {
  state?: "default" | "inherited" | "custom" | "mixed"
  onReset?: () => void
}

/** How a hint or description shows: a compact line under the row, or a help icon with a tooltip. */
export type HintDisplay = "line" | "help"

/** "row": label left (104 px, 112 px from 64rem), control right. "stack": label above control. */
export type FieldLayout = "row" | "stack"

const controlHeight = "h-11 lg:h-8"
const rowHeight = "min-h-11 lg:min-h-8"
const focusWithin = "focus-within:border-foreground focus-within:ring-2 focus-within:ring-ring/40"

/** The bordered box of a number or colour field. Mixed values use the sunk fill. */
function fieldBox(
  mixed: boolean,
  disabled: boolean | undefined,
  ...classes: (string | undefined)[]
) {
  return cn(
    fieldBoxClassName,
    focusWithin,
    controlHeight,
    mixed && "bg-background",
    disabled && "opacity-50",
    ...classes,
  )
}

function isChanged(state: FieldMetadata["state"]) {
  return state === "custom" || state === "mixed"
}

/** Yellow changed dot. Always pair it with a bold label (the design never uses yellow alone). */
export function ChangedMarker({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="changed-marker"
      className={cn("size-1.5 shrink-0 rounded-full bg-mark ring-1 ring-black/20", className)}
    />
  )
}

/** Help icon. The text is in the title (pointer) and in an sr-only span that `id` names. */
export function HelpTip({
  text,
  id,
  className,
}: {
  text: string
  id?: string
  className?: string
}) {
  return (
    <span
      data-slot="help-tip"
      title={text}
      className={cn("inline-flex shrink-0 cursor-help text-muted-foreground", className)}
    >
      <CircleHelp aria-hidden="true" className="size-3.5" />
      <span id={id} className="sr-only">
        {text}
      </span>
    </span>
  )
}

function ChangeStatus({ label, state, onReset }: FieldMetadata & { label: string }) {
  const changed = isChanged(state)
  return (
    <>
      {changed && (
        <span className="sr-only">
          {state === "mixed" ? "Changed on some selected pages" : "Changed from notebook default"}
        </span>
      )}
      {onReset && (
        <button
          type="button"
          data-slot="field-reset"
          className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none after:absolute after:-inset-1.5 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background lg:size-6 lg:after:-inset-1"
          aria-label={`Reset ${label} to notebook defaults`}
          title="Reset to notebook default"
          onClick={onReset}
        >
          <RotateCcw aria-hidden="true" className="size-3.5" />
        </button>
      )}
    </>
  )
}

export function Field({
  label,
  htmlFor,
  hint,
  hintDisplay = "line",
  layout = "row",
  className,
  state,
  onReset,
  labelAside,
  children,
}: {
  label: string
  htmlFor: string
  /** Added. A small control at the end of the label column, for example a lock toggle. */
  labelAside?: ReactNode
  hint?: string
  /** Added. Default "line". */
  hintDisplay?: HintDisplay
  /** Added. Default "row". */
  layout?: FieldLayout
  /** Added. Classes for the outer element. */
  className?: string
  children: ReactNode
} & FieldMetadata) {
  const changed = isChanged(state)
  const hintId = `${htmlFor}-hint`
  const stacked = layout === "stack"
  return (
    <div
      data-slot="field"
      data-layout={layout}
      data-changed={changed || undefined}
      className={cn("grid min-w-0 content-start gap-1", className)}
    >
      <div
        className={cn("flex min-w-0 gap-2", stacked ? "flex-col" : cn(rowHeight, "items-center"))}
      >
        <div
          className={cn(
            "flex min-w-0 items-center gap-1.5",
            stacked ? "w-full" : "w-26 shrink-0 lg:w-(--field-label-width)",
          )}
        >
          {changed && <ChangedMarker />}
          <label
            className={cn(
              "line-clamp-2 min-w-0 flex-1 text-xs leading-4 [overflow-wrap:anywhere]",
              changed ? "font-semibold text-foreground" : "text-muted-foreground",
            )}
            htmlFor={htmlFor}
            title={label}
          >
            {label}
          </label>
          {hint && hintDisplay === "help" && <HelpTip text={hint} id={hintId} />}
          <ChangeStatus label={label} state={state} onReset={onReset} />
          {labelAside}
        </div>
        <div className={cn("min-w-0", stacked ? "w-full" : "flex-1")}>{children}</div>
      </div>
      {hint && hintDisplay === "line" && (
        <p id={hintId} className="text-xs leading-4 text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}

function roundToStep(value: number, step: number) {
  return step === 1 ? Math.round(value) : value
}

/** Keeps the typed text while it is not a valid value, and commits valid values at once. */
function useNumberDraft(
  value: number | undefined,
  {
    min,
    max,
    step,
    onChange,
  }: { min: number; max: number; step: number; onChange: (value: number) => void },
) {
  const [draft, setDraft] = useState<{ text: string; committed: number | undefined } | null>(null)
  const shownDraft = draft && Object.is(draft.committed, value) ? draft.text : null
  return {
    displayValue: shownDraft ?? value ?? "",
    handleChange(event: ChangeEvent<HTMLInputElement>) {
      const parsed = event.target.valueAsNumber
      const valid = Number.isFinite(parsed) && parsed >= min && parsed <= max
      const committed = valid ? roundToStep(parsed, step) : value
      setDraft({ text: event.target.value, committed })
      if (valid) onChange(roundToStep(parsed, step))
    },
    handleBlur(event: FocusEvent<HTMLInputElement>) {
      const parsed = event.target.valueAsNumber
      if (Number.isFinite(parsed)) {
        const committed = Math.min(max, Math.max(min, roundToStep(parsed, step)))
        if (!Object.is(committed, value)) onChange(committed)
      }
      setDraft(null)
    },
  }
}

function UnitSuffix({ id, unit }: { id: string; unit: string | undefined }) {
  if (!unit) return null
  return (
    <span id={id} className="shrink-0 pr-2 text-xs text-muted-foreground">
      {unit}
    </span>
  )
}

/**
 * Number input with draft handling and an optional unit suffix inside the field.
 * Use it alone to compose rows with two inputs (for example position X and Y).
 */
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
}: {
  id?: string
  /** Used for the mixed-value accessible name. */
  label: string
  value: number | undefined
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  disabled?: boolean
  unit?: string
  ariaLabel?: string
  ariaDescribedBy?: string
  className?: string
}) {
  const unitId = useId()
  const mixed = value === undefined
  const { displayValue, handleChange, handleBlur } = useNumberDraft(value, {
    min,
    max,
    step,
    onChange,
  })
  const describedBy = [ariaDescribedBy, unit && unitId].filter(Boolean).join(" ")

  return (
    <div
      data-slot="number-input"
      data-mixed={mixed || undefined}
      className={fieldBox(mixed, disabled, "flex min-w-0 items-center", className)}
    >
      <input
        id={id}
        data-slot="input"
        type="number"
        className="h-full w-full min-w-0 [appearance:textfield] bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed lg:text-xs [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        value={displayValue}
        {...(mixed
          ? { placeholder: "Mixed", "aria-label": `${label} (mixed values)` }
          : { "aria-label": ariaLabel })}
        aria-describedby={describedBy || undefined}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={handleChange}
        onBlur={handleBlur}
      />
      <UnitSuffix id={unitId} unit={unit} />
    </div>
  )
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  disabled,
  unit,
  hint,
  hintDisplay = "line",
  layout,
  className,
  state,
  onReset,
}: {
  label: string
  value: number | undefined
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  disabled?: boolean
  /** Added. Unit suffix inside the field, for example "mm", "pt", "dots". */
  unit?: string
  /** Added. */
  hint?: string
  /** Added. */
  hintDisplay?: HintDisplay
  /** Added. */
  layout?: FieldLayout
  /** Added. Classes for the outer Field element. */
  className?: string
} & FieldMetadata) {
  const id = useId()
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      hintDisplay={hintDisplay}
      layout={layout}
      className={className}
      state={state}
      onReset={onReset}
    >
      <NumberInput
        id={id}
        label={label}
        value={value}
        onChange={onChange}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        unit={unit}
        ariaDescribedBy={hint ? `${id}-hint` : undefined}
      />
    </Field>
  )
}

function ColorInput({
  id,
  label,
  value,
  onChange,
  disabled,
  ariaDescribedBy,
}: {
  id: string
  label: string
  value: string | undefined
  onChange: (value: string) => void
  disabled?: boolean
  ariaDescribedBy?: string
}) {
  const mixed = value === undefined
  return (
    <div
      data-slot="color-input"
      data-mixed={mixed || undefined}
      className={fieldBox(mixed, disabled, "relative flex min-w-0 items-center gap-2 px-2")}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0 rounded-sm border",
          mixed ? "border-dashed border-border-strong bg-card" : "border-black/15",
        )}
        style={mixed ? undefined : { backgroundColor: value }}
      />
      <input
        id={id}
        data-slot="color"
        className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        type="color"
        value={value ?? "#000000"}
        disabled={disabled}
        aria-label={mixed ? `${label} (mixed values; choose color)` : label}
        aria-describedby={ariaDescribedBy}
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
  )
}

export function ColorField({
  label,
  value,
  onChange,
  disabled,
  hint,
  hintDisplay = "line",
  layout,
  className,
  state,
  onReset,
}: {
  label: string
  value: string | undefined
  onChange: (value: string) => void
  disabled?: boolean
  /** Added. */
  hint?: string
  /** Added. */
  hintDisplay?: HintDisplay
  /** Added. */
  layout?: FieldLayout
  /** Added. Classes for the outer Field element. */
  className?: string
} & FieldMetadata) {
  const id = useId()
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      hintDisplay={hintDisplay}
      layout={layout}
      className={className}
      state={state}
      onReset={onReset}
    >
      <ColorInput
        id={id}
        label={label}
        value={value}
        onChange={onChange}
        disabled={disabled}
        ariaDescribedBy={hint ? `${id}-hint` : undefined}
      />
    </Field>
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
  /** Added. */
  ariaDescribedBy?: string
  className?: string
  disabled?: boolean
  optionStyle?: (value: string) => CSSProperties
}) {
  const mixed = value === undefined
  return (
    <select
      id={id}
      data-slot="select"
      data-mixed={mixed || undefined}
      className={cn(
        fieldBoxClassName,
        controlHeight,
        "select-chevron min-w-0 cursor-pointer appearance-none truncate pr-7 pl-2 text-base lg:text-xs",
        "data-[mixed]:bg-background data-[mixed]:text-muted-foreground",
        className,
      )}
      value={value ?? ""}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      {mixed && (
        <option value="" disabled>
          Mixed
        </option>
      )}
      {Object.entries(options).map(([optionValue, label]) => (
        <option value={optionValue} key={optionValue} style={optionStyle?.(optionValue)}>
          {label}
        </option>
      ))}
    </select>
  )
}

export function CheckboxField({
  checked,
  onChange,
  title,
  description,
  descriptionDisplay = "line",
  className = "",
  disabled,
  state,
  onReset,
}: {
  checked: boolean | undefined
  onChange: (checked: boolean) => void
  title: string
  description: string
  /** Added. Default "line". */
  descriptionDisplay?: HintDisplay
  className?: string
  disabled?: boolean
} & FieldMetadata) {
  const mixed = checked === undefined
  const changed = isChanged(state)
  const descriptionId = useId()
  return (
    <div
      data-slot="checkbox-field"
      data-changed={changed || undefined}
      className={cn("grid min-w-0 gap-0.5", className)}
    >
      <div className={cn("flex min-w-0 items-center gap-1.5", rowHeight)}>
        <label
          className={cn(
            "flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-1 text-sm text-foreground lg:text-xs",
            disabled && "cursor-not-allowed opacity-50",
          )}
        >
          <input
            type="checkbox"
            data-slot="checkbox"
            className="size-4 shrink-0 cursor-pointer accent-foreground disabled:cursor-not-allowed"
            checked={checked ?? false}
            disabled={disabled}
            aria-checked={mixed ? "mixed" : checked}
            aria-describedby={descriptionId}
            ref={(input) => {
              if (input) input.indeterminate = mixed
            }}
            onChange={(event) => onChange(event.target.checked)}
          />
          <span className={cn("min-w-0", changed && "font-semibold")}>
            {title}
            {mixed ? " · Mixed" : ""}
          </span>
        </label>
        {changed && <ChangedMarker />}
        {descriptionDisplay === "help" && <HelpTip text={description} id={descriptionId} />}
        <ChangeStatus label={title} state={state} onReset={onReset} />
      </div>
      {descriptionDisplay === "line" && (
        <p id={descriptionId} className="pl-6 text-xs leading-4 text-muted-foreground">
          {description}
        </p>
      )}
    </div>
  )
}
