import { Copy, Dices, Info, RotateCcw } from "lucide-react"
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
  useId,
  useState,
} from "react"

import { ArtworkEditor, type ArtworkEditorProps } from "@/components/artwork-editor"
import {
  ChangedMarker,
  CheckboxField,
  ColorField,
  Field,
  type FieldMetadata,
  HelpTip,
  NumberField,
  SelectControl,
} from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import { fieldBoxClassName, Input } from "@/components/ui/input"
import { SegmentedControl, TabBar, TabBarTrigger, Tabs, TabsContent } from "@/components/ui/tabs"
import { isPageNumberTextSupported, numberFonts } from "@/lib/font-loading"
import {
  changeSelectedTemplate,
  editSudokuSelection,
  type PageTemplate,
  resetSelectedAppearance,
  type SudokuSelectionEdit,
  selectionValue,
  updateSelectedAppearance,
  updateSelectedContent,
} from "@/lib/page-editing"
import { patternLabels, templateLabels } from "@/lib/page-labels"
import { displayedPage } from "@/lib/page-numbering"
import {
  type PageAppearance,
  type PageAppearanceOverride,
  type ResolvedPageAppearance,
  resolvePageAppearance,
  type Settings,
  type SettingsUpdate,
} from "@/lib/settings"
import { SUDOKU_MAX_BOARDS } from "@/lib/sudoku"
import type { SudokuDifficulty } from "@/lib/sudoku-difficulty"
import { cn } from "@/lib/utils"

export type PagePropertiesProps = {
  settings: Settings
  currentPage: number
  selectedPages: number[]
  editingDefaults: boolean
  pageSize: { width: number; height: number }
  onSettingsChange: SettingsUpdate
} & Pick<
  ArtworkEditorProps,
  | "artworkSelection"
  | "onArtworkSelectionChange"
  | "artworkAspectRatioLocked"
  | "onArtworkAspectRatioLockChange"
>

type AppearanceEditor = Pick<
  PagePropertiesProps,
  "settings" | "selectedPages" | "editingDefaults" | "onSettingsChange"
> & { appearances: ResolvedPageAppearance[] }

const AppearanceContext = createContext<AppearanceEditor | null>(null)

type AppearanceKey = keyof ResolvedPageAppearance
type NumberSettingKey = {
  [Key in keyof PageAppearance]: PageAppearance[Key] extends number ? Key : never
}[keyof PageAppearance]
type StringSettingKey = {
  [Key in keyof PageAppearance]: PageAppearance[Key] extends string ? Key : never
}[keyof PageAppearance]

function useAppearanceEditor() {
  const editor = useContext(AppearanceContext)
  if (!editor) throw new Error("Appearance fields require the page inspector")
  return editor
}

function useAppearanceField<Key extends AppearanceKey>(key: Key) {
  const { settings, selectedPages, editingDefaults, appearances, onSettingsChange } =
    useAppearanceEditor()
  const value = selectionValue(appearances, (appearance) => appearance[key])
  const overrideKey =
    key === "numberVisibility" ? "numberVisible" : (key as keyof PageAppearanceOverride)
  const customCount = editingDefaults
    ? 0
    : selectedPages.reduce(
        (count, page) =>
          count + Number(Object.hasOwn(settings.pageAppearanceOverrides[page] ?? {}, overrideKey)),
        0,
      )
  const state: FieldMetadata["state"] = editingDefaults
    ? "default"
    : customCount === 0
      ? "inherited"
      : customCount === selectedPages.length
        ? "custom"
        : "mixed"

  return {
    value,
    state,
    onReset:
      !editingDefaults && customCount > 0
        ? () =>
            onSettingsChange(
              "pageAppearanceOverrides",
              updateSelectedAppearance(
                settings.pageAppearanceOverrides,
                selectedPages,
                overrideKey,
                undefined,
              ),
            )
        : undefined,
    onChange: (nextValue: ResolvedPageAppearance[Key]) => {
      if (editingDefaults) {
        onSettingsChange(
          key as keyof PageAppearance,
          nextValue as PageAppearance[keyof PageAppearance],
        )
        return
      }
      onSettingsChange(
        "pageAppearanceOverrides",
        updateSelectedAppearance(
          settings.pageAppearanceOverrides,
          selectedPages,
          overrideKey,
          nextValue as PageAppearanceOverride[typeof overrideKey],
        ),
      )
    },
  }
}

/** Inspector section: 12/600 title with an optional help icon or action, and a top border. */
function Section({
  title,
  help,
  aside,
  children,
}: {
  title: string
  help?: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="inspector-section">
      <div className="inspector-section-header">
        <h3 className="inspector-section-title">{title}</h3>
        {help && <HelpTip text={help} />}
        <span className="flex-1" />
        {aside}
      </div>
      {children}
    </section>
  )
}

function Note({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-xs leading-4 text-muted-foreground", className)}>{children}</p>
}

/** A property row for controls that a label element cannot name (segmented controls, toggle pairs). */
function PropertyRow({
  label,
  changed = false,
  mixed = false,
  help,
  children,
  trailing,
}: {
  label: string
  changed?: boolean
  mixed?: boolean
  help?: string
  children: ReactNode
  trailing?: ReactNode
}) {
  return (
    <div className="inspector-row" data-changed={changed || undefined}>
      <div className="inspector-row-label">
        {changed && <ChangedMarker />}
        <span
          className={cn(
            "min-w-0 flex-1 text-xs leading-4",
            changed ? "font-semibold text-foreground" : "text-muted-foreground",
          )}
        >
          {label}
          {mixed && <span className="block text-muted-foreground font-normal">Mixed</span>}
        </span>
        {help && <HelpTip text={help} />}
        {trailing}
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-1.5">{children}</div>
    </div>
  )
}

function NumberSettingField({
  setting,
  ...props
}: {
  setting: NumberSettingKey
  label: string
  min: number
  max: number
  step?: number
  unit?: string
  hint?: string
}) {
  const field = useAppearanceField(setting)
  return <NumberField {...props} hintDisplay="help" {...field} />
}

function ColorSettingField({
  setting,
  label,
}: {
  setting:
    | "dotColor"
    | "crossColor"
    | "lineColor"
    | "graphMajorColor"
    | "borderColor"
    | "numberColor"
  label: string
}) {
  const field = useAppearanceField(setting)
  return <ColorField label={label} {...field} />
}

function SelectSettingField<Key extends StringSettingKey>({
  setting,
  label,
  options,
  hint,
}: {
  setting: Key
  label: string
  options: Record<string, string>
  hint?: string
}) {
  const id = useId()
  const { value, state, onReset, onChange } = useAppearanceField(setting)
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      hintDisplay="help"
      state={state}
      onReset={onReset}
    >
      <SelectControl
        id={id}
        value={value}
        options={options}
        ariaDescribedBy={hint ? `${id}-hint` : undefined}
        onChange={(next) => onChange(next as ResolvedPageAppearance[Key])}
      />
    </Field>
  )
}

const pointPatternFields = {
  dots: {
    size: { setting: "dotSize", label: "Dot size", min: 0.05, max: 2 },
    spacing: "dotSpacing",
    color: { setting: "dotColor", label: "Color" },
  },
  cross: {
    size: { setting: "crossLineWidth", label: "Thickness", min: 0.05, max: 1 },
    spacing: "crossSpacing",
    color: { setting: "crossColor", label: "Color" },
  },
} as const

function PointPatternFields({ pattern }: { pattern: "dots" | "cross" }) {
  const fields = pointPatternFields[pattern]
  return (
    <>
      {pattern === "cross" && (
        <>
          <NumberSettingField
            setting="crossHorizontalLength"
            label="Horizontal length"
            unit="mm"
            min={0.1}
            max={10}
            step={0.1}
            hint="Lengths span each full stroke, from end to end."
          />
          <NumberSettingField
            setting="crossVerticalLength"
            label="Vertical length"
            unit="mm"
            min={0.1}
            max={10}
            step={0.1}
            hint="Lengths span each full stroke, from end to end."
          />
        </>
      )}
      <NumberSettingField {...fields.size} unit="mm" step={0.05} />
      <NumberSettingField
        setting={fields.spacing}
        label="Spacing"
        unit="mm"
        min={2}
        max={20}
        step={0.5}
      />
      {pattern === "dots" && (
        <>
          <NumberSettingField
            setting="dotMajorEvery"
            label="Major every"
            unit="dots"
            min={0}
            max={20}
            hint="Set the interval to 0 to disable major dots."
          />
          <NumberSettingField
            setting="dotMajorSize"
            label="Major size"
            unit="mm"
            min={0.05}
            max={4}
            step={0.05}
          />
        </>
      )}
      <ColorSettingField {...fields.color} />
    </>
  )
}

function LinePatternFields({ graph }: { graph: boolean }) {
  return (
    <>
      <NumberSettingField
        setting="lineWidth"
        label={graph ? "Thin width" : "Line width"}
        unit="mm"
        min={0.05}
        max={1}
        step={0.05}
      />
      <NumberSettingField
        setting="lineSpacing"
        label={graph ? "Cell size" : "Spacing"}
        unit="mm"
        min={3}
        max={20}
        step={0.5}
      />
      <ColorSettingField setting="lineColor" label={graph ? "Thin color" : "Color"} />
    </>
  )
}

function GraphFields() {
  const { value, onChange, ...metadata } = useAppearanceField("graphCompleteBlocks")
  return (
    <>
      <NumberSettingField
        setting="graphMajorEvery"
        label="Cells per block"
        unit="cells"
        min={2}
        max={20}
      />
      <NumberSettingField
        setting="graphMajorLineWidth"
        label="Thick width"
        unit="mm"
        min={0.05}
        max={2}
        step={0.05}
      />
      <ColorSettingField setting="graphMajorColor" label="Thick color" />
      <CheckboxField
        checked={value}
        onChange={onChange}
        {...metadata}
        title="Complete blocks only"
        description="Remove partial cell groups and center the grid."
      />
    </>
  )
}

const slantAngleField = (
  <NumberSettingField
    setting="slantAngle"
    label="Angle"
    unit="°"
    min={5}
    max={45}
    hint="Angle from vertical, in degrees."
  />
)

const patternSectionTitles: Record<PageAppearance["pattern"], string> = {
  dots: "Dots",
  cross: "Crosses",
  lines: "Lines",
  grid: "Grid",
  graph: "Graph paper",
  fourLine: "Four-line",
  slant: "Slant lines",
  blank: "Blank",
}

/** The fields of one pattern; null when the pattern has none. */
function patternFields(pattern: PageAppearance["pattern"] | undefined): ReactNode {
  switch (pattern) {
    case undefined:
      return (
        <Note>
          Patterns are mixed. Choose a pattern to edit its specific settings across the selection.
        </Note>
      )
    case "blank":
      return null
    case "dots":
    case "cross":
      return <PointPatternFields pattern={pattern} />
    default:
      return (
        <>
          <LinePatternFields graph={pattern === "graph"} />
          {pattern === "fourLine" && (
            <NumberSettingField
              setting="fourLineGap"
              label="Group gap"
              unit="mm"
              min={0}
              max={20}
              step={0.5}
              hint="Four lines per group, with a wider gap between groups for handwriting practice."
            />
          )}
          {pattern === "slant" && slantAngleField}
          {pattern === "graph" && <GraphFields />}
        </>
      )
  }
}

function PatternDetails({
  pattern,
  overlayPattern,
}: {
  pattern: PageAppearance["pattern"] | undefined
  overlayPattern: PageAppearance["overlayPattern"] | undefined
}) {
  const fields = patternFields(pattern)
  const slantOverlay = overlayPattern === "slant" && pattern !== "slant"
  return (
    <>
      {fields && (
        <Section title={pattern ? patternSectionTitles[pattern] : "Pattern settings"}>
          {fields}
        </Section>
      )}
      {slantOverlay && (
        <Section
          title="Slant overlay"
          help="Slant lines are drawn over the page pattern using its spacing, width, and color."
        >
          {slantAngleField}
        </Section>
      )}
    </>
  )
}

function TemplateSuppressionNotice() {
  return (
    <p className="rounded-md border bg-muted px-3 py-2 text-xs leading-4 text-muted-foreground">
      The selection includes title, index, or Sudoku templates, which replace the pattern and
      border. Select only default pages, or choose Default page in Content, to edit these settings.
      Existing appearance values are retained.
    </p>
  )
}

function StyleTab({ templatesSuppressStyle }: { templatesSuppressStyle: boolean }) {
  const pattern = useAppearanceField("pattern")
  const overlay = useAppearanceField("overlayPattern")
  return (
    <TabsContent value="style" className="mt-0">
      <Section title="Pattern">
        {templatesSuppressStyle ? (
          <TemplateSuppressionNotice />
        ) : (
          <>
            <SelectSettingField setting="pattern" label="Pattern" options={patternLabels} />
            <SelectSettingField
              setting="overlayPattern"
              label="Overlay"
              options={{ none: "None", slant: "Slant lines" }}
              hint="Slant lines are drawn over the page pattern using its spacing, width, and color."
            />
          </>
        )}
      </Section>
      {!templatesSuppressStyle && (
        <PatternDetails pattern={pattern.value} overlayPattern={overlay.value} />
      )}
    </TabsContent>
  )
}

function NumberVisibilityField() {
  const { value, state, onReset, onChange } = useAppearanceField("numberVisible")
  return (
    <Field label="Numbers" htmlFor="numbered-pages" state={state} onReset={onReset}>
      <SelectControl
        id="numbered-pages"
        value={value === undefined ? undefined : value ? "shown" : "hidden"}
        onChange={(next) => onChange(next === "shown")}
        options={{ shown: "Shown", hidden: "Hidden" }}
      />
    </Field>
  )
}

function PageNumberTextField() {
  const { value, state, onReset, onChange } = useAppearanceField("pageNumberText")
  return (
    <Field
      label="Displayed"
      htmlFor="displayed-page-number"
      state={state}
      onReset={onReset}
      hintDisplay="help"
      hint="Displayed number: up to 24 English letters, numbers, spaces, or punctuation. Editing applies the same text to every selected page. Clear or reset to restore each page’s automatic number."
    >
      <Input
        id="displayed-page-number"
        value={value ?? ""}
        placeholder={value === undefined ? "Mixed" : "Automatic"}
        maxLength={24}
        aria-describedby="displayed-page-number-hint"
        onChange={(event) => {
          const text = event.target.value
          if (!isPageNumberTextSupported(text)) return
          if (text) onChange(text)
          else onReset?.()
        }}
      />
    </Field>
  )
}

function NumberFontField() {
  const { value, state, onReset, onChange } = useAppearanceField("numberFont")
  return (
    <Field label="Font" htmlFor="number-font" state={state} onReset={onReset}>
      <SelectControl
        id="number-font"
        ariaLabel="Page number font"
        value={value}
        options={Object.fromEntries(
          numberFonts.map((font) => [font.value, `${font.label} (1 2 3)`]),
        )}
        optionStyle={(fontFamily) => ({ fontFamily })}
        onChange={onChange}
      />
    </Field>
  )
}

function isChanged(state: FieldMetadata["state"]) {
  return state === "custom" || state === "mixed"
}

const resetButtonClassName =
  "relative inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none after:absolute after:-inset-1.5 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background lg:size-6 lg:after:-inset-1"

/** Bold and Italic: two separate overrides shown as one "Style" row of toggle buttons. */
function NumberStyleRow() {
  const bold = useAppearanceField("numberBold")
  const italic = useAppearanceField("numberItalic")
  const toggles = [
    { label: "Bold", field: bold, glyph: <strong className="font-bold">B</strong> },
    { label: "Italic", field: italic, glyph: <em className="font-bold">I</em> },
  ]
  const mixed = toggles.some(({ field }) => field.value === undefined)
  return (
    <PropertyRow
      label="Style"
      changed={toggles.some(({ field }) => isChanged(field.state))}
      mixed={mixed}
    >
      {toggles.map(({ label, field, glyph }) => (
        <Button
          key={label}
          type="button"
          variant="outline"
          size="icon"
          aria-label={label}
          aria-pressed={field.value === undefined ? "mixed" : field.value}
          title={field.value === undefined ? `${label}: mixed` : label}
          className={cn(
            "text-sm",
            field.value === undefined && "border-dashed border-border-strong bg-background",
          )}
          onClick={() => field.onChange(!field.value)}
        >
          {glyph}
        </Button>
      ))}
      {toggles.map(({ label, field }) =>
        field.state === "mixed" || field.state === "custom" ? (
          <span key={`${label}-status`} className="sr-only">
            {label}{" "}
            {field.state === "mixed"
              ? "changed on some selected pages"
              : "changed from notebook default"}
          </span>
        ) : null,
      )}
      <span className="flex-1" />
      {toggles.map(({ label, field }) =>
        field.onReset ? (
          <button
            key={`${label}-reset`}
            type="button"
            data-slot="field-reset"
            className={resetButtonClassName}
            aria-label={`Reset ${label} to notebook defaults`}
            title={`Reset ${label.toLowerCase()} to notebook default`}
            onClick={field.onReset}
          >
            <span aria-hidden="true" className="text-xs font-semibold">
              {label === "Bold" ? "B" : "I"}
            </span>
            <RotateCcw aria-hidden="true" className="size-3" />
          </button>
        ) : null,
      )}
    </PropertyRow>
  )
}

function LayoutTab({
  pageSize,
  templatesSuppressStyle,
}: {
  pageSize: PagePropertiesProps["pageSize"]
  templatesSuppressStyle: boolean
}) {
  const { settings, editingDefaults, appearances, onSettingsChange } = useAppearanceEditor()
  const maxMargin = Math.max(...appearances.map((appearance) => appearance.margin))
  return (
    <TabsContent value="layout" className="mt-0">
      <Section title="Margins">
        <NumberSettingField setting="margin" label="Margin" unit="mm" min={0} max={30} />
        <NumberSettingField
          setting="gutterMargin"
          label="Gutter"
          unit="mm"
          min={0}
          max={Math.max(0, pageSize.width - maxMargin * 2 - 10)}
          step={0.5}
        />
        <Note>The gutter is added to the binding-side margin.</Note>
      </Section>
      <Section title="Border">
        {templatesSuppressStyle ? (
          <TemplateSuppressionNotice />
        ) : (
          <>
            <NumberSettingField
              setting="borderWidth"
              label="Width"
              unit="mm"
              min={0}
              max={2}
              step={0.1}
            />
            <ColorSettingField setting="borderColor" label="Border color" />
          </>
        )}
      </Section>
      <Section
        title="Page numbers"
        help="Number styling is retained when numbers are hidden. Title pages inherit hidden numbers unless customized."
      >
        {editingDefaults ? (
          <SelectSettingField
            setting="numberVisibility"
            label="Numbers"
            options={{
              both: "Left & right",
              right: "Right only",
              left: "Left only",
              none: "Hidden",
            }}
          />
        ) : (
          <NumberVisibilityField />
        )}
        <SelectSettingField
          setting="numberPosition"
          label="Position"
          options={{ outer: "Outer corners", center: "Centered" }}
        />
        {!editingDefaults && <PageNumberTextField />}
        <NumberFontField />
        <NumberSettingField
          setting="numberFontSize"
          label="Size"
          unit="pt"
          min={4}
          max={72}
          step={0.5}
        />
        <ColorSettingField setting="numberColor" label="Number color" />
        <NumberStyleRow />
        {editingDefaults && (
          <NumberField
            label="Automatic sequence starts at"
            value={settings.firstPage}
            state="default"
            min={1}
            max={9999}
            onChange={(value) => onSettingsChange("firstPage", value)}
          />
        )}
      </Section>
    </TabsContent>
  )
}

type ContentEditorProps = Pick<
  PagePropertiesProps,
  "settings" | "selectedPages" | "onSettingsChange"
>

function ContentTextField({
  settings,
  selectedPages,
  onSettingsChange,
  template,
  field,
  label,
  maxLength,
  placeholder,
  multiline = false,
}: ContentEditorProps & {
  template: "title" | "index"
  field: "title" | "subtitle" | "entries"
  label: string
  maxLength?: number
  placeholder?: string
  multiline?: boolean
}) {
  const id = useId()
  const value = selectionValue(selectedPages, (page) => {
    const content = settings.customPages[page]
    if (content?.type !== template) return ""
    if (field === "title") return content.title
    if (field === "subtitle" && content.type === "title") return content.subtitle
    if (field === "entries" && content.type === "index") return content.entries
    return ""
  })
  const inputProps = {
    id,
    value: value ?? "",
    placeholder: value === undefined ? "Mixed" : placeholder,
    maxLength,
    onChange: (event: { target: { value: string } }) =>
      onSettingsChange(
        "customPages",
        updateSelectedContent(settings.customPages, selectedPages, (content) =>
          content?.type === template ? { ...content, [field]: event.target.value } : content,
        ),
      ),
  }
  return (
    <Field
      label={label}
      htmlFor={id}
      layout={multiline ? "stack" : "row"}
      hint={multiline ? "Use one entry per line. Put a | before its page number." : undefined}
    >
      {multiline ? (
        <textarea
          {...inputProps}
          aria-describedby={`${id}-hint`}
          className={cn(
            fieldBoxClassName,
            "min-h-32 w-full resize-y px-2 py-1.5 text-base placeholder:text-muted-foreground lg:text-xs",
          )}
        />
      ) : (
        <Input {...inputProps} />
      )}
    </Field>
  )
}

const sudokuDifficultyOptions = (
  [
    ["easy", "Easy"],
    ["medium", "Medium"],
    ["hard", "Hard"],
  ] as const satisfies readonly (readonly [SudokuDifficulty, string])[]
).map(([value, label]) => ({ value, label }))

const boardCountOptions = Object.fromEntries(
  Array.from({ length: SUDOKU_MAX_BOARDS }, (_, index) => [String(index + 1), String(index + 1)]),
)

const wideButtonClassName = "h-auto min-h-11 w-full whitespace-normal py-1.5 lg:h-auto lg:min-h-8"

function SudokuControls({
  settings,
  selectedPages,
  currentPage,
  variant,
  onEdit,
}: Pick<PagePropertiesProps, "settings" | "selectedPages" | "currentPage"> & {
  variant: "sudoku" | "sudoku-solution"
  onEdit: (edit: SudokuSelectionEdit) => void
}) {
  const helpId = useId()
  const noun = variant === "sudoku" ? "puzzles" : "solutions"
  const difficulty = selectionValue(selectedPages, (page) => {
    const content = settings.customPages[page]
    return content?.type === variant ? content.difficulty : undefined
  })
  const count = selectionValue(selectedPages, (page) => {
    const content = settings.customPages[page]
    return content?.type === variant ? String(content.boards.length) : undefined
  })
  const generationHelp = `Generation creates different ${noun} for each selected page. ${
    variant === "sudoku"
      ? `Copy uses the focused page’s ${noun}, count, and difficulty on every selected page.`
      : "Copy uses the chosen page’s boards, count, and difficulty on every selected page — puzzles are solved, solutions are copied as is."
  }`
  return (
    <>
      <PropertyRow
        label="Difficulty"
        mixed={difficulty === undefined}
        help={`Easy uses single-candidate cells. Medium also requires finding a digit’s only possible position in a row, column, or box. Hard needs techniques beyond those singles. Changing difficulty replaces every selected page’s ${noun} while keeping its own board count.`}
      >
        <SegmentedControl
          ariaLabel="Difficulty"
          value={difficulty}
          options={sudokuDifficultyOptions}
          itemClassName="px-1"
          onChange={(value) => {
            if (value !== difficulty) onEdit({ type: "difficulty", difficulty: value })
          }}
        />
      </PropertyRow>
      <Field
        label="Boards per page"
        htmlFor="sudoku-board-count"
        hintDisplay="help"
        hint={
          variant === "sudoku"
            ? `Each 9×9 puzzle has a unique solution and fits within its page’s margins. Changing board count retains each page’s own remaining ${noun} and generates only additional boards.`
            : "Choosing this template on a Sudoku page replaces its puzzles with their solutions. Each solution is the unique completion of its puzzle and fits within its page’s margins. Changing board count retains each page’s own remaining solutions and generates only additional boards."
        }
      >
        <SelectControl
          id="sudoku-board-count"
          value={count}
          options={boardCountOptions}
          ariaDescribedBy="sudoku-board-count-hint"
          onChange={(value) => onEdit({ type: "count", count: Number(value) })}
        />
      </Field>
      <Button
        type="button"
        variant="outline"
        className={wideButtonClassName}
        aria-describedby={helpId}
        onClick={() => onEdit({ type: "generate" })}
      >
        <Dices aria-hidden="true" />
        Generate unique {noun} per page
      </Button>
      <SudokuCopyControls
        settings={settings}
        selectedPages={selectedPages}
        currentPage={currentPage}
        variant={variant}
        noun={noun}
        helpId={helpId}
        onEdit={onEdit}
      />
      <p className="flex items-start gap-1.5 text-xs leading-4 text-muted-foreground">
        <span className="min-w-0 flex-1">
          {variant === "sudoku"
            ? "Each puzzle has one solution. Pattern and border are hidden on Sudoku pages."
            : "Each solution completes its puzzle. Pattern and border are hidden on these pages."}
        </span>
        <HelpTip text={generationHelp} id={helpId} />
      </p>
    </>
  )
}

function SudokuCopyControls({
  settings,
  selectedPages,
  currentPage,
  variant,
  noun,
  helpId,
  onEdit,
}: Pick<PagePropertiesProps, "settings" | "selectedPages" | "currentPage"> & {
  variant: "sudoku" | "sudoku-solution"
  noun: string
  helpId: string
  onEdit: (edit: SudokuSelectionEdit) => void
}) {
  const sourcePage = selectedPages.includes(currentPage) ? currentPage : selectedPages[0]
  if (variant === "sudoku") {
    const single = selectedPages.length <= 1
    return (
      <Button
        type="button"
        variant="outline"
        className={wideButtonClassName}
        disabled={single}
        title={single ? "Select more than one page to copy puzzles to them." : undefined}
        aria-describedby={helpId}
        onClick={() => onEdit({ type: "copy", sourcePage })}
      >
        <Copy aria-hidden="true" />
        Copy page {displayedPage(settings, sourcePage)} {noun} to selection
      </Button>
    )
  }
  const sourceCandidates = Object.keys(settings.customPages)
    .map(Number)
    .filter((page) => {
      const content = settings.customPages[page]
      return (
        (content?.type === "sudoku" || content?.type === "sudoku-solution") &&
        !selectedPages.includes(page)
      )
    })
    .sort((a, b) => a - b)
  if (sourceCandidates.length === 0) return null
  return (
    <Field label="Copy solutions from" htmlFor="sudoku-solution-source">
      <SelectControl
        id="sudoku-solution-source"
        value={String(sourceCandidates[0])}
        options={Object.fromEntries(
          sourceCandidates.map((page) => [String(page), `Page ${displayedPage(settings, page)}`]),
        )}
        ariaDescribedBy={helpId}
        onChange={(value) => onEdit({ type: "copy", sourcePage: Number(value) })}
      />
    </Field>
  )
}

const templateHelp =
  "Title, index, and Sudoku templates replace the pattern and border. Title templates hide page numbers by default; appearance overrides are retained."

/** Notes and fields for the chosen template. */
function TemplateFields({
  template,
  onSudokuEdit,
  ...props
}: PagePropertiesProps & {
  template: string | undefined
  onSudokuEdit: ComponentProps<typeof SudokuControls>["onEdit"]
}) {
  return (
    <>
      {template === undefined && (
        <Note>
          Templates are mixed. Choose a template before editing content. Pages already using that
          template keep their existing content.
        </Note>
      )}
      {template === "handwriting-index" && (
        <Note>
          Ruled rows for handwritten entries and page numbers. Nothing to type before printing.
        </Note>
      )}
      {template === "title" && (
        <>
          <ContentTextField
            {...props}
            template="title"
            field="title"
            label="Title"
            maxLength={40}
            placeholder="My Notebook"
          />
          <ContentTextField
            {...props}
            template="title"
            field="subtitle"
            label="Subtitle"
            maxLength={60}
            placeholder="Name or date"
          />
        </>
      )}
      {template === "index" && (
        <>
          <ContentTextField
            {...props}
            template="index"
            field="title"
            label="Heading"
            maxLength={40}
          />
          <ContentTextField
            {...props}
            template="index"
            field="entries"
            label="Entries"
            multiline
            placeholder={"Projects | 4\nNotes | 12"}
          />
        </>
      )}
      {(template === "sudoku" || template === "sudoku-solution") && (
        <SudokuControls {...props} variant={template} onEdit={onSudokuEdit} />
      )}
    </>
  )
}

function PageTab(props: PagePropertiesProps) {
  const { settings, selectedPages, editingDefaults, onSettingsChange } = props
  const [error, setError] = useState("")
  const template = selectionValue(
    selectedPages,
    (page) => settings.customPages[page]?.type ?? "default",
  )
  function applyContentChange(change: () => Settings["customPages"]) {
    try {
      const customPages = change()
      onSettingsChange("customPages", customPages)
      setError("")
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not generate puzzles. Try again.")
    }
  }
  return (
    <TabsContent value="page" className="mt-0">
      <Section title="Template" help={editingDefaults ? undefined : templateHelp}>
        {editingDefaults ? (
          <Note>
            Templates belong to pages, not notebook defaults. Select one or more pages in Pages to
            choose templates and edit their text or puzzles.
          </Note>
        ) : (
          <>
            <Field label="Template" htmlFor="page-template">
              <SelectControl
                id="page-template"
                value={template}
                options={templateLabels}
                onChange={(value) =>
                  applyContentChange(() =>
                    changeSelectedTemplate(
                      settings.customPages,
                      selectedPages,
                      value as PageTemplate,
                    ),
                  )
                }
              />
            </Field>
            <TemplateFields
              {...props}
              template={template}
              onSudokuEdit={(edit) =>
                applyContentChange(() =>
                  editSudokuSelection(settings.customPages, selectedPages, edit),
                )
              }
            />
            {error && (
              <p role="alert" className="text-xs leading-4 text-destructive">
                {error}
              </p>
            )}
          </>
        )}
      </Section>
      <ArtworkEditor {...props} key={`${editingDefaults}:${props.currentPage}`} />
    </TabsContent>
  )
}

function selectionRanges(pages: number[]) {
  const ranges: string[] = []
  let start = pages[0]
  let end = start
  function appendRange() {
    ranges.push(start === end ? String(start) : `${start}–${end}`)
  }
  for (const page of pages.slice(1)) {
    if (page === end + 1) end = page
    else {
      appendRange()
      start = page
      end = page
    }
  }
  appendRange()
  if (ranges.length === 1) return ranges[0]
  return `${ranges.slice(0, -1).join(", ")} and ${ranges[ranges.length - 1]}`
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`
}

/** What a single page shows: its template (with the board count) or its pattern. */
function pageContentLabel(settings: Settings, page: number) {
  const content = settings.customPages[page]
  if (content?.type === "sudoku" || content?.type === "sudoku-solution") {
    return `${templateLabels[content.type]}, ${plural(content.boards.length, "board")}`
  }
  if (content) return templateLabels[content.type]
  return patternLabels[resolvePageAppearance(settings, page).pattern]
}

/** One short line under the inspector title that says what the target is. */
function selectionSummary(
  settings: Settings,
  selectedPages: number[],
  editingDefaults: boolean,
  hasOverrides: boolean,
) {
  if (editingDefaults) return "Every page uses these values unless you change that page."
  if (selectedPages.length > 1) {
    const pages = selectionRanges(selectedPages)
    return `Pages ${pages}. A change sets only that value on each page.`
  }
  const page = selectedPages[0]
  let target = pageContentLabel(settings, page)
  const images = settings.artwork.pages[page]?.length ?? 0
  if (images > 0) target += ` with ${plural(images, "image")}`
  return `${target}. ${hasOverrides ? "Other" : "All"} values come from the notebook defaults.`
}

export function PageProperties(props: PagePropertiesProps): ReactNode {
  const [activeTab, setActiveTab] = useState<"style" | "layout" | "page">("style")
  const resetHintId = useId()
  const { settings, selectedPages, editingDefaults, pageSize, onSettingsChange } = props
  const appearances = editingDefaults
    ? [{ ...settings, numberVisible: settings.numberVisibility !== "none", pageNumberText: "" }]
    : selectedPages.map((page) => resolvePageAppearance(settings, page))
  const templatesSuppressStyle =
    !editingDefaults && selectedPages.some((page) => settings.customPages[page] !== undefined)
  const hasOverrides = selectedPages.some(
    (page) => Object.keys(settings.pageAppearanceOverrides[page] ?? {}).length > 0,
  )
  const title = editingDefaults
    ? "Notebook defaults"
    : selectedPages.length === 1
      ? `Page ${selectedPages[0]}`
      : plural(selectedPages.length, "page")
  const summary = selectionSummary(settings, selectedPages, editingDefaults, hasOverrides)
  return (
    <aside className="page-inspector" aria-label="Page properties">
      <AppearanceContext.Provider
        value={{ settings, selectedPages, editingDefaults, appearances, onSettingsChange }}
      >
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as typeof activeTab)}
          className="inspector-tabs"
        >
          <div className="inspector-header">
            <div className="inspector-target">
              <h2 className="inspector-title">{title}</h2>
              <p className="inspector-summary" title={summary}>
                {summary}
              </p>
            </div>
            <TabBar>
              <TabBarTrigger value="style">Style</TabBarTrigger>
              <TabBarTrigger value="layout">Layout</TabBarTrigger>
              <TabBarTrigger value="page">Content</TabBarTrigger>
            </TabBar>
          </div>
          <div className="inspector-body">
            <StyleTab templatesSuppressStyle={templatesSuppressStyle} />
            <LayoutTab pageSize={pageSize} templatesSuppressStyle={templatesSuppressStyle} />
            <PageTab {...props} />
          </div>
        </Tabs>
      </AppearanceContext.Provider>
      <div className="inspector-footer" data-idle={!editingDefaults && !hasOverrides}>
        {editingDefaults ? (
          <>
            <Info aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
            <p className="min-w-0 flex-1 truncate">Changes on single pages are kept</p>
          </>
        ) : (
          <>
            <ChangedMarker />
            <p className="min-w-0 flex-1 truncate">
              {selectedPages.length === 1 ? "Changed on this page" : "Changed on these pages"}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={!hasOverrides}
              aria-describedby={resetHintId}
              title="Reset every appearance value of the selected pages to the notebook defaults"
              onClick={() =>
                onSettingsChange(
                  "pageAppearanceOverrides",
                  resetSelectedAppearance(settings.pageAppearanceOverrides, selectedPages),
                )
              }
            >
              Reset all
            </Button>
            <span id={resetHintId} className="sr-only">
              Resets every appearance property of the selected pages, including numbering, to the
              notebook defaults. Templates and content are kept.
            </span>
          </>
        )}
      </div>
    </aside>
  )
}
