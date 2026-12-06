import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CircleDot,
  File as FileIcon,
  Plus,
  Trash2,
} from "lucide-react"
import { type ReactNode, useSyncExternalStore } from "react"

import {
  CheckboxField,
  Field,
  HelpTip,
  NumberField,
  NumberInput,
  SelectControl,
} from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import { TabBar, TabBarTrigger, Tabs, TabsContent } from "@/components/ui/tabs"
import { type Binding, isFoldedBinding } from "@/lib/imposition"
import type { NotebookDocument } from "@/lib/notebook-document"
import { getPageLayout } from "@/lib/page-layout"
import { formatMillimeters, type Orientation, paperSizes } from "@/lib/paper"
import {
  type BindingEdge,
  getPunchHoles,
  type HoleGroup,
  type PunchHolePlacement,
} from "@/lib/punch-holes"
import type { Settings, SettingsUpdate } from "@/lib/settings"
import { tropheeColors } from "@/lib/trophee-colors"
import { cn } from "@/lib/utils"

export type BookSetupProps = {
  settings: Settings
  document: NotebookDocument
  onSettingsChange: SettingsUpdate
  onPunchHolePlacementChange: (placement: PunchHolePlacement) => void
}

const hintClassName = "text-xs leading-4 text-muted-foreground"

const desktopQuery = "(min-width: 64rem)"
function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia(desktopQuery)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}
/** True from 64rem: the sections are a vertical list there, and a segmented control below. */
function useDesktop() {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(desktopQuery).matches,
    () => false,
  )
}

function moveItem<T>(items: T[], from: number, to: number) {
  const moved = [...items]
  moved.splice(to, 0, moved.splice(from, 1)[0])
  return moved
}

function ReorderControls({
  index,
  count,
  upLabel,
  downLabel,
  removeLabel,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  index: number
  count: number
  upLabel: string
  downLabel: string
  removeLabel: string
  onMoveUp: () => void
  onMoveDown: () => void
  onRemove: () => void
}) {
  return (
    <div className="flex shrink-0 gap-0.5">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={upLabel}
        title={upLabel}
        disabled={index === 0}
        onClick={onMoveUp}
      >
        <ArrowUp />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={downLabel}
        title={downLabel}
        disabled={index === count - 1}
        onClick={onMoveDown}
      >
        <ArrowDown />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={removeLabel}
        title={removeLabel}
        onClick={onRemove}
      >
        <Trash2 />
      </Button>
    </div>
  )
}

function Divider() {
  return <hr className="my-1 border-border" />
}

function paperName(id: (typeof paperSizes)[number]["id"]) {
  if (id.startsWith("a")) return id.toUpperCase()
  return id.charAt(0).toUpperCase() + id.slice(1)
}

function PaperTab({ settings, document, onSettingsChange }: BookSetupProps) {
  const { pageSize, pageName } = document
  const folded = isFoldedBinding(settings.binding)
  const cutFold = document.pageLayout.layout === "four-up"
  const resultLabel = folded
    ? cutFold
      ? "cuts & folds to"
      : "folds to"
    : settings.yotsumeTwoUp
      ? "cuts to"
      : "full-size"
  const previewColors = [{ name: "White (default)", hex: "#fffef9" }, ...tropheeColors]
  return (
    <TabsContent value="paper" className="mt-0 grid content-start gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold">Paper sheet</span>
        <span className="text-xs text-muted-foreground">{resultLabel}</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {paperSizes.map((paperSize) => {
          const selected = settings.paper === paperSize.id
          const sheetSize = getPageLayout(
            paperSize.id,
            settings.binding,
            settings.yotsumeOrientation,
            settings.yotsumeTwoUp,
            settings.cutAndFold,
          ).paper
          const result = folded
            ? cutFold
              ? paperSize.cutPageName
              : paperSize.pageName
            : settings.yotsumeTwoUp
              ? paperSize.pageName
              : paperSize.sheetName
          return (
            <button
              type="button"
              key={paperSize.id}
              aria-pressed={selected}
              className={cn(
                "flex h-11 min-w-0 items-center gap-2 rounded-md border px-2.5 text-left text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background lg:h-10",
                selected
                  ? "border-foreground bg-accent"
                  : "border-border bg-card hover:border-border-strong",
              )}
              onClick={() => onSettingsChange("paper", paperSize.id)}
            >
              <strong className="w-13 shrink-0 truncate font-semibold">
                {paperName(paperSize.id)}
              </strong>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">
                {formatMillimeters(sheetSize.width)} × {formatMillimeters(sheetSize.height)} mm
              </span>
              <span
                className={cn(
                  "shrink-0 truncate",
                  selected ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span className="sr-only">{resultLabel} </span>
                {result}
              </span>
              {selected && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
            </button>
          )
        })}
      </div>
      {folded && (
        <CheckboxField
          checked={settings.cutAndFold}
          onChange={(checked) => onSettingsChange("cutAndFold", checked)}
          title="Cut in half, then fold"
          description="Each full printer sheet makes two folded sheets. For example, cut A4 into two A5 halves, then fold each half for A6 pages."
        />
      )}
      <Divider />
      <div className="flex min-h-11 items-center gap-2 lg:min-h-8">
        <span className="w-26 shrink-0 text-xs text-muted-foreground lg:w-(--field-label-width)">
          Finished page
        </span>
        <span className="min-w-0 text-xs font-semibold">
          {pageName}, {formatMillimeters(pageSize.width)} × {formatMillimeters(pageSize.height)} mm
        </span>
      </div>
      <Field
        label="Preview paper color"
        htmlFor="preview-paper-color"
        hint="Paper color shows in the preview only. PDF pages stay white."
      >
        <div className="relative" title="Clairefontaine Trophée screen swatches">
          <span
            className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 rounded-sm border border-black/15"
            style={{ backgroundColor: settings.previewPaperColor }}
            aria-hidden="true"
          />
          <SelectControl
            id="preview-paper-color"
            className="w-full pl-8"
            ariaDescribedBy="preview-paper-color-hint"
            value={settings.previewPaperColor}
            onChange={(value) => onSettingsChange("previewPaperColor", value)}
            options={Object.fromEntries(previewColors.map((color) => [color.hex, color.name]))}
          />
        </div>
      </Field>
      <CheckboxField
        checked={settings.pageDivider}
        onChange={(checked) => onSettingsChange("pageDivider", checked)}
        title={cutFold ? "Vertical fold line" : "Print a divider line on the fold"}
        descriptionDisplay="help"
        description={
          cutFold
            ? "A thin vertical fold line on each half. The dashed horizontal cutting line is always printed."
            : "A thin line at the fold between the two pages of each sheet."
        }
      />
    </TabsContent>
  )
}

const maxDrawnSignatures = 6
const maxDrawnSheets = 6

/** Nested folded sheets for each signature, drawn from the real document. */
function SignatureDiagram({ settings, document }: Pick<BookSetupProps, "settings" | "document">) {
  const signatures = document.signatureCount
  const cutFold = document.pageLayout.layout === "four-up"
  const sheetsEach = settings.sheets * (cutFold ? 2 : 1)
  if (signatures < 1 || signatures * sheetsEach * 4 !== document.totalPages) return null
  const drawn = Math.min(signatures, maxDrawnSignatures)
  const lines = Math.min(sheetsEach, maxDrawnSheets)
  const signatureNumbers = Array.from({ length: drawn }, (_, index) => index + 1)
  const sheetNumbers = Array.from({ length: lines }, (_, index) => index)
  const dx = 28 / Math.max(lines, 4)
  const dy = 36 / Math.max(lines, 4)
  const sheetWord = (cutFold ? "folded " : "") + (sheetsEach === 1 ? "sheet" : "sheets")
  const caption = `${signatures} ${signatures === 1 ? "signature" : "signatures"} × ${sheetsEach} ${sheetWord} × 4 pages = ${document.totalPages} pages`
  return (
    <figure
      data-slot="signature-diagram"
      className="hidden min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-lg border bg-card p-4 lg:flex"
    >
      <div className="flex flex-wrap items-end justify-center gap-x-8 gap-y-4" aria-hidden="true">
        {signatureNumbers.map((number) => (
          <div className="flex flex-col items-center gap-2.5" key={number}>
            <svg
              width="76"
              height="92"
              viewBox="0 0 76 92"
              fill="none"
              className="text-foreground"
              aria-hidden="true"
            >
              {sheetNumbers.map((line) => (
                <path
                  key={line}
                  d={`M${2 + line * dx} ${4 + line * 3} L38 ${86 - line * dy} L${74 - line * dx} ${4 + line * 3}`}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              ))}
              <circle cx="38" cy="86" r="4" className="fill-mark" stroke="currentColor" />
            </svg>
            <span className="text-xs text-muted-foreground">Signature {number}</span>
          </div>
        ))}
        {signatures > drawn && (
          <span className="self-center text-xs text-muted-foreground">
            +{signatures - drawn} more
          </span>
        )}
      </div>
      <figcaption className="text-xs font-medium">{caption}</figcaption>
    </figure>
  )
}

function bindingHint(settings: Settings) {
  if (settings.binding === "saddle")
    return "All sheets nest into one signature. Best for smaller books."
  if (settings.binding !== "yotsume")
    return "Each signature is folded separately, then sewn together."
  return settings.yotsumeTwoUp
    ? "Prints two sequential leaves per sheet. Cut in half, stack in page order, then sew with four-hole stab binding."
    : "Prints one leaf per sheet. Stack in page order, then sew with four-hole stab binding."
}

function BindingTab({ settings, document, onSettingsChange }: BookSetupProps) {
  const { signatureCount } = document
  const yotsume = settings.binding === "yotsume"
  const cutFold = document.pageLayout.layout === "four-up"
  return (
    <TabsContent value="binding" className="mt-0 flex flex-col gap-2.5">
      <Field label="Binding" htmlFor="binding">
        <SelectControl
          id="binding"
          value={settings.binding}
          onChange={(value) => onSettingsChange("binding", value as Binding)}
          options={{
            coptic: "Coptic / multi-signature",
            saddle: "Saddle stitch",
            yotsume: "Japanese stab / yotsume toji",
          }}
        />
      </Field>
      {yotsume && (
        <>
          <Field label="Binding edge" htmlFor="binding-edge">
            <SelectControl
              id="binding-edge"
              value={settings.bindingEdge}
              onChange={(value) => onSettingsChange("bindingEdge", value as BindingEdge)}
              options={{ left: "Left", right: "Right" }}
            />
          </Field>
          <Field label="Page orientation" htmlFor="page-orientation">
            <SelectControl
              id="page-orientation"
              value={settings.yotsumeOrientation}
              onChange={(value) => onSettingsChange("yotsumeOrientation", value as Orientation)}
              options={{ portrait: "Portrait", landscape: "Landscape" }}
            />
          </Field>
          <CheckboxField
            checked={settings.yotsumeTwoUp}
            onChange={(checked) => onSettingsChange("yotsumeTwoUp", checked)}
            title="Two-up, cut in half"
            description="Print two leaves per sheet instead of using the full sheet."
          />
        </>
      )}
      {isFoldedBinding(settings.binding) && (
        <NumberField
          label="Signatures"
          value={signatureCount}
          min={1}
          max={32}
          disabled={settings.binding === "saddle"}
          onChange={(value) => onSettingsChange("signatures", value)}
        />
      )}
      <NumberField
        label={yotsume ? "Sheets" : "Printer sheets each"}
        value={settings.sheets}
        min={1}
        max={32}
        onChange={(value) => onSettingsChange("sheets", value)}
      />
      <div className="flex items-start gap-1.5">
        <p className={hintClassName}>
          {bindingHint(settings)}
          {cutFold &&
            ` Each signature contains ${settings.sheets * 2} folded sheets, using the equivalent of ${settings.sheets} printer sheets.`}
        </p>
        {cutFold && (
          <HelpTip
            className="mt-0.5"
            text={`Cut the ordered printer stack, place the upper pile on the lower pile, then split into groups of ${settings.sheets * 2} halves. Fold and nest each group in order.`}
          />
        )}
      </div>
      {!yotsume && <SignatureDiagram settings={settings} document={document} />}
    </TabsContent>
  )
}

/** Holes of the first set along the binding edge, from the same function the print guide uses. */
function GuideStrip({ settings, document }: Pick<BookSetupProps, "settings" | "document">) {
  const { pageSize, punchHoleSets } = document
  const first = punchHoleSets[0]
  const folded = isFoldedBinding(settings.binding)
  const holes = first
    ? getPunchHoles(pageSize, settings.bindingEdge, 1, settings.punchHoleEndInset, [first], folded)
    : []
  const length = pageSize.height
  const pad = length * 0.04
  const width = length + pad * 2
  const height = Math.max(12, length * 0.06)
  const radius = Math.max(settings.punchHoleDiameter / 2, length * 0.009)
  const inset = settings.punchHoleEndInset
  return (
    <figure
      data-slot="hole-guide-preview"
      className="grid gap-1 rounded-lg border bg-card px-4 pt-3 pb-2"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-8 w-full text-foreground"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <line
          x1={pad}
          x2={pad + length}
          y1={height / 2}
          y2={height / 2}
          className="stroke-border-strong"
          vectorEffect="non-scaling-stroke"
        />
        {[inset, length - inset].map((y) => (
          <line
            key={y}
            x1={pad + y}
            x2={pad + y}
            y1={height / 2 - radius * 2}
            y2={height / 2 + radius * 2}
            className="stroke-border-strong"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {holes.map((hole) => (
          <circle
            key={hole.y}
            cx={pad + hole.y}
            cy={height / 2}
            r={radius}
            className="fill-card"
            stroke="currentColor"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <figcaption className="text-xs text-muted-foreground">
        {holes.length} {holes.length === 1 ? "hole" : "holes"}
        {folded ? " on the center fold" : " in set 1"}, {formatMillimeters(inset)} mm end inset
      </figcaption>
    </figure>
  )
}

function AddGroupButton({ onClick, label }: { onClick: () => void; label?: string }) {
  return (
    <Button type="button" variant="sunk" size="xs" aria-label={label} onClick={onClick}>
      <Plus /> Add group
    </Button>
  )
}

function HolesTab({
  settings,
  document,
  onSettingsChange,
  onPunchHolePlacementChange,
}: BookSetupProps) {
  const { punchHoleSets, pageSize } = document
  const yotsume = settings.binding === "yotsume"
  const totalHoles = punchHoleSets.reduce(
    (total, set) => total + set.groups.reduce((setTotal, group) => setTotal + group.holes, 0),
    0,
  )
  function updateHoleSet(setIndex: number, change: Partial<Settings["punchHoleSets"][number]>) {
    onSettingsChange(
      "punchHoleSets",
      settings.punchHoleSets.map((set, index) =>
        index === setIndex ? { ...set, ...change } : set,
      ),
    )
  }
  function updateHoleGroup(
    setIndex: number,
    groupIndex: number,
    key: keyof HoleGroup,
    value: number,
  ) {
    updateHoleSet(setIndex, {
      groups: settings.punchHoleSets[setIndex].groups.map((group, index) =>
        index === groupIndex ? { ...group, [key]: value } : group,
      ),
    })
  }
  function addGroup(setIndex: number) {
    updateHoleSet(setIndex, {
      groups: [
        ...settings.punchHoleSets[setIndex].groups,
        { id: crypto.randomUUID(), holes: 1, weight: 1 },
      ],
    })
  }
  return (
    <TabsContent value="holes" className="mt-0 grid content-start gap-2.5">
      <Field
        label="Punch indicators"
        htmlFor="punch-indicators"
        hint="A separate guide is appended after the notebook without changing its pagination."
        hintDisplay="help"
      >
        <SelectControl
          id="punch-indicators"
          ariaDescribedBy="punch-indicators-hint"
          value={settings.punchHolePlacement}
          onChange={(value) => onPunchHolePlacementChange(value as PunchHolePlacement)}
          options={{
            every: "Every page",
            "signature-front": "Each signature · sheet 1 front",
            "signature-back": "Each signature · last sheet back",
            separate: "Separate guide sheet",
            none: "None",
          }}
        />
      </Field>
      <fieldset
        className={cn(
          "grid min-w-0 gap-2.5",
          settings.punchHolePlacement === "none" && "opacity-45",
        )}
        disabled={settings.punchHolePlacement === "none"}
      >
        <NumberField
          label="End inset"
          unit="mm"
          value={settings.punchHoleEndInset}
          min={5}
          max={Math.max(5, pageSize.height / 2 - 1)}
          step={0.5}
          onChange={(value) => onSettingsChange("punchHoleEndInset", value)}
        />
        <NumberField
          label="Hole diameter"
          unit="mm"
          value={settings.punchHoleDiameter}
          min={0.5}
          max={10}
          step={0.5}
          onChange={(value) => onSettingsChange("punchHoleDiameter", value)}
        />
        <Divider />
        <div className="flex min-h-8 items-center gap-2">
          <span className="text-xs font-semibold">
            {yotsume ? "Horizontal sets" : "Pattern groups"}
          </span>
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
            {yotsume ? "" : "Center fold, "}
            {totalHoles} holes
          </span>
          {!yotsume && punchHoleSets.length > 0 && <AddGroupButton onClick={() => addGroup(0)} />}
        </div>
        {punchHoleSets.map((set, setIndex) => (
          <div
            className={cn("grid gap-2", yotsume && "rounded-lg border bg-card p-2.5")}
            key={set.id}
          >
            {yotsume && (
              <>
                <div className="flex min-h-8 items-center gap-2">
                  <span className="flex-1 text-xs font-semibold">Set {setIndex + 1}</span>
                  {settings.punchHoleSets.length > 1 && (
                    <ReorderControls
                      index={setIndex}
                      count={settings.punchHoleSets.length}
                      upLabel={`Move hole set ${setIndex + 1} up`}
                      downLabel={`Move hole set ${setIndex + 1} down`}
                      removeLabel={`Remove hole set ${setIndex + 1}`}
                      onMoveUp={() =>
                        onSettingsChange(
                          "punchHoleSets",
                          moveItem(settings.punchHoleSets, setIndex, setIndex - 1),
                        )
                      }
                      onMoveDown={() =>
                        onSettingsChange(
                          "punchHoleSets",
                          moveItem(settings.punchHoleSets, setIndex, setIndex + 1),
                        )
                      }
                      onRemove={() =>
                        onSettingsChange(
                          "punchHoleSets",
                          settings.punchHoleSets.filter((_, index) => index !== setIndex),
                        )
                      }
                    />
                  )}
                </div>
                <NumberField
                  label="Edge offset"
                  unit="mm"
                  value={set.offset}
                  min={2}
                  max={Math.max(2, pageSize.width / 2)}
                  step={0.5}
                  onChange={(value) => updateHoleSet(setIndex, { offset: value })}
                />
              </>
            )}
            {set.groups.map((group, groupIndex) => {
              const name = `Group ${groupIndex + 1}`
              const where = yotsume ? ` in set ${setIndex + 1}` : ""
              return (
                <div
                  className="flex flex-wrap items-center gap-1.5 lg:flex-nowrap"
                  key={group.id}
                  data-slot="hole-group"
                >
                  <span className="w-full text-xs text-muted-foreground lg:w-[70px] lg:shrink-0">
                    {name}
                  </span>
                  <NumberInput
                    label={`${name} holes${where}`}
                    ariaLabel={`${name} holes${where}`}
                    unit="holes"
                    className="flex-1"
                    value={group.holes}
                    min={0}
                    max={20}
                    onChange={(value) => updateHoleGroup(setIndex, groupIndex, "holes", value)}
                  />
                  <NumberInput
                    label={`${name} weight${where}`}
                    ariaLabel={`${name} weight${where}`}
                    unit="weight"
                    className="flex-1"
                    value={group.weight}
                    min={1}
                    max={1000}
                    onChange={(value) => updateHoleGroup(setIndex, groupIndex, "weight", value)}
                  />
                  <ReorderControls
                    index={groupIndex}
                    count={set.groups.length}
                    upLabel={`Move group ${groupIndex + 1} up in set ${setIndex + 1}`}
                    downLabel={`Move group ${groupIndex + 1} down in set ${setIndex + 1}`}
                    removeLabel={`Remove group ${groupIndex + 1} from set ${setIndex + 1}`}
                    onMoveUp={() =>
                      updateHoleSet(setIndex, {
                        groups: moveItem(set.groups, groupIndex, groupIndex - 1),
                      })
                    }
                    onMoveDown={() =>
                      updateHoleSet(setIndex, {
                        groups: moveItem(set.groups, groupIndex, groupIndex + 1),
                      })
                    }
                    onRemove={() =>
                      updateHoleSet(setIndex, {
                        groups: set.groups.filter((_, index) => index !== groupIndex),
                      })
                    }
                  />
                </div>
              )
            })}
            {yotsume && (
              <div className="flex justify-end">
                <AddGroupButton
                  label={`Add group to set ${setIndex + 1}`}
                  onClick={() => addGroup(setIndex)}
                />
              </div>
            )}
          </div>
        ))}
        {yotsume && (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              onSettingsChange("punchHoleSets", [
                ...settings.punchHoleSets,
                {
                  id: crypto.randomUUID(),
                  offset: 18,
                  groups: [{ id: crypto.randomUUID(), holes: 1, weight: 1 }],
                },
              ])
            }
          >
            <Plus /> Add horizontal set
          </Button>
        )}
        <GuideStrip settings={settings} document={document} />
      </fieldset>
      <p className={hintClassName}>
        Weights divide the area between the end insets. Add a zero-hole group as a spacer, for
        example 3 / 0 / 3 holes.
        {yotsume
          ? " Each horizontal set has its own edge offset and groups."
          : " Folded bindings use one set on the center fold."}
      </p>
    </TabsContent>
  )
}

const sections = [
  { value: "binding", label: "Binding", icon: BookOpen },
  { value: "paper", label: "Paper", icon: FileIcon },
  { value: "holes", label: "Holes", icon: CircleDot },
] as const

const setupNote =
  "Changing paper recalculates printing without changing page styles. Reducing page count hides pages beyond the new end; increase it again to restore them."

/** Closes the enclosing WorkspaceDialog through its cancel handler, the same path as Escape. */
function closeEnclosingDialog(element: HTMLElement) {
  element.closest("dialog")?.dispatchEvent(new Event("cancel", { cancelable: true }))
}

export function BookSetup(props: BookSetupProps): ReactNode {
  const { sides, totalPages, guideSides } = props.document
  const desktop = useDesktop()
  return (
    <div data-slot="book-setup" className="book-setup flex min-h-full flex-col bg-background">
      <div className="flex items-center gap-1.5 px-4 pt-3 pb-2 lg:hidden">
        <h3 className="text-base leading-5 font-semibold">Notebook setup</h3>
        <HelpTip
          text={`Choose your binding and paper. Page styles and content are kept. ${setupNote}`}
        />
      </div>

      <Tabs
        defaultValue="binding"
        orientation={desktop ? "vertical" : "horizontal"}
        className="flex-1 gap-0 lg:grid lg:min-h-124 lg:grid-cols-[168px_minmax(0,1fr)]"
      >
        <div className="px-4 pb-1 lg:bg-muted lg:p-2">
          <TabBar
            aria-label="Setup sections"
            className="lg:sticky lg:top-15 lg:h-auto lg:flex-col lg:gap-0.5 lg:bg-transparent lg:p-0"
          >
            {sections.map(({ value, label, icon: Icon }) => (
              <TabBarTrigger
                key={value}
                value={value}
                className="lg:h-8 lg:flex-none lg:justify-start lg:gap-2 lg:px-2"
              >
                <Icon aria-hidden="true" className="hidden lg:block" />
                {label}
              </TabBarTrigger>
            ))}
          </TabBar>
        </div>

        <div className="flex min-w-0 flex-col px-4 pt-2 pb-4 lg:p-5">
          <BindingTab {...props} />
          <PaperTab {...props} />
          <HolesTab {...props} />
        </div>
      </Tabs>

      <div
        data-slot="setup-totals"
        className="sticky bottom-0 z-10 flex min-h-12 flex-wrap items-center gap-x-5 gap-y-2 border-t bg-background px-4 py-2 lg:min-h-14 lg:px-5"
      >
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-xs" aria-live="polite">
          {(
            [
              [totalPages, "pages"],
              [sides.length / 2 + guideSides, "printer sheets"],
              [sides.length + guideSides, "printed sides"],
            ] as const
          ).map(([value, label]) => (
            <span key={label} className="whitespace-nowrap">
              <strong className="mr-1.5 text-[13px] font-semibold">{value}</strong>
              <span className="text-muted-foreground">{label}</span>
            </span>
          ))}
        </div>
        <HelpTip text={setupNote} className="hidden lg:inline-flex" />
        <Button
          type="button"
          data-slot="setup-done"
          className="ml-auto hidden px-5 [dialog_&]:inline-flex"
          onClick={(event) => closeEnclosingDialog(event.currentTarget)}
        >
          Done
        </Button>
      </div>
    </div>
  )
}
