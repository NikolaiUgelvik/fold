import { ChevronLeft, ChevronRight, Printer } from "lucide-react"
import { type ReactNode, useMemo, useState } from "react"
import { CheckboxField, SelectControl } from "@/components/form-controls"
import { PageSvg } from "@/components/notebook-page"
import { Button } from "@/components/ui/button"
import type { PrintPass } from "@/lib/imposition"
import type { NotebookDocument } from "@/lib/notebook-document"
import { formatMillimeters, getPaperSize } from "@/lib/paper"
import { createPrintPlan, type PrintSheet } from "@/lib/print-plan"
import type { Settings } from "@/lib/settings"

export type PrintPreparationProps = {
  settings: Settings
  document: NotebookDocument
  onPrint: (pass: PrintPass, includeGuide: boolean) => void
  busy: boolean
  error: string | null
}

function passInstructions(settings: Settings, pass: PrintPass, cutFold: boolean) {
  switch (pass) {
    case "all": {
      const edge =
        cutFold ||
        (settings.binding === "yotsume" &&
          !settings.yotsumeTwoUp &&
          settings.yotsumeOrientation === "portrait")
          ? "long"
          : "short"
      return `For a printer, enable double-sided printing and flip on the ${edge} edge. For a PDF, choose Save as PDF in the browser dialog; duplex is a setting for printing that PDF later.`
    }
    case "fronts":
      return "Manual duplex · first pass. Print single-sided, then reload the stack without reordering it. Print the backs next. Test one sheet first to establish your printer’s feed orientation."
    case "guide":
      return "Print the punch guide separately, single-sided, at actual size. It is not part of the page sequence."
    default:
      return "Manual duplex · second pass. Print single-sided. Choose same-order backs when the first front sheet is on top of the stack; choose reversed backs when the last front sheet is on top."
  }
}

function PrintSteps({
  settings,
  pass,
  cutFold,
}: {
  settings: Settings
  pass: PrintPass
  cutFold: boolean
}) {
  const assembly =
    settings.binding === "yotsume"
      ? settings.yotsumeTwoUp
        ? "Cut each sheet in half, then stack the leaves in page order before sewing."
        : "Stack full sheets in page order before sewing."
      : cutFold
        ? `Stack all notebook printer sheets in order with fronts facing up and printer sheet 1 on top. Cut the entire ordered pile across the dashed horizontal middle line. Place the upper pile on top of the lower pile without turning or reversing either pile. Split the combined stack from the top into groups of ${settings.sheets * 2} halves, one group per Signature. Fold each half along its vertical middle and nest the Folded Sheets in stack order within each Signature, then assemble the Signatures in order.`
        : "Fold and nest the sheets within each Signature, then assemble the Signatures in order."
  const steps: ReactNode[] = [
    <>
      <strong className="font-semibold">Actual size / 100%.</strong> Turn off browser headers and
      footers. Do not fit or shrink to printable area.
    </>,
    passInstructions(settings, pass, cutFold),
    assembly,
  ]
  return (
    <section className="grid gap-2.5" aria-labelledby="print-steps-title">
      <h3 id="print-steps-title" className="text-xs font-semibold">
        In the browser print dialog
      </h3>
      <ol className="grid gap-2.5">
        {steps.map((step, index) => (
          <li key={stepKeys[index]} className="flex gap-2.5 text-xs leading-[18px]">
            <span
              aria-hidden="true"
              className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs leading-none font-semibold"
            >
              {index + 1}
            </span>
            <span className="min-w-0 flex-1">{step}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

const stepKeys = ["size", "pass", "assembly"] as const

function SheetArtwork({ document, sheet }: { document: NotebookDocument; sheet: PrintSheet }) {
  const { layout, paper } = document.pageLayout
  return (
    <div
      className="print-sheet-preview grid overflow-hidden bg-white shadow-paper"
      data-layout={layout}
      data-divider={sheet.settings.pageDivider ? "on" : "off"}
      style={{
        aspectRatio: `${paper.width} / ${paper.height}`,
        width: `min(100% - 40px, calc(var(--print-sheet-max-height) * ${paper.width / paper.height}))`,
      }}
    >
      {sheet.pages.map((page) => (
        <div key={page} className="min-h-0 min-w-0 overflow-hidden">
          <PageSvg
            settings={sheet.settings}
            punchHoleSets={document.punchHoleSets}
            logicalPage={page}
            paperColor="none"
            showPunchHoles={sheet.punchHolePages.has(page)}
            className="block h-full w-full"
          />
        </div>
      ))}
    </div>
  )
}

function SheetPreview({ document, sheets }: { document: NotebookDocument; sheets: PrintSheet[] }) {
  const [sideIndex, setSideIndex] = useState(0)
  const index = Math.min(sideIndex, Math.max(0, sheets.length - 1))
  const options = Object.fromEntries(
    sheets.map((sheet, i) => [
      String(i),
      sheet.side === "punch-guide"
        ? "Separate punch guide"
        : sheet.foldedSheets
          ? `Printer sheet ${sheet.sheet} · ${sheet.side}`
          : `Signature ${sheet.signature} · Sheet ${sheet.sheet} · ${sheet.side}`,
    ]),
  )
  const sheet = sheets[index]
  return (
    <section
      data-slot="print-sheet-inspector"
      className="flex min-w-0 flex-col items-center gap-4 bg-mat p-5 text-mat-ink"
      aria-labelledby="print-inspect-title"
    >
      <h3 id="print-inspect-title" className="sr-only">
        Inspect printed sheets
      </h3>
      <p id="print-inspect-hint" className="sr-only">
        Every output side is available, across all {document.signatureCount} Signatures. This
        changes only the preview, not which sides are printed.
      </p>
      {sheet ? (
        <>
          <div className="flex w-full flex-wrap items-center gap-2">
            <label htmlFor="print-preview-side" className="sr-only">
              Preview sheet side
            </label>
            <SelectControl
              id="print-preview-side"
              className="w-full sm:w-[250px] lg:w-[250px]"
              ariaDescribedBy="print-inspect-hint"
              value={String(index)}
              options={options}
              onChange={(value) => setSideIndex(Number(value))}
            />
            <div
              data-slot="print-side-pager"
              className="ml-auto flex h-12 items-center gap-0.5 rounded-[10px] bg-ink p-1 text-primary-foreground shadow-float lg:h-10"
            >
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-primary-foreground hover:bg-white/12"
                aria-label="Previous print side"
                disabled={index === 0}
                onClick={() => setSideIndex(index - 1)}
              >
                <ChevronLeft />
              </Button>
              <span className="px-1.5 text-xs whitespace-nowrap" aria-live="polite">
                Output side {index + 1} of {sheets.length}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-primary-foreground hover:bg-white/12"
                aria-label="Next print side"
                disabled={index >= sheets.length - 1}
                onClick={() => setSideIndex(index + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
          {sheet.foldedSheets && (
            <div className="grid w-full gap-0.5 text-xs">
              {sheet.foldedSheets.map((position, row) => (
                <p key={`${position.signature}-${position.sheet}`}>
                  {row === 0 ? "Upper" : "Lower"}: Signature {position.signature} · Folded Sheet{" "}
                  {position.sheet}
                </p>
              ))}
            </div>
          )}
          <div className="flex w-full flex-1 items-center justify-center">
            <SheetArtwork document={document} sheet={sheet} />
          </div>
          <p className="text-xs">Preview only. All {sheets.length} sides print.</p>
        </>
      ) : (
        <p className="text-xs">No sides are available for this print pass.</p>
      )}
    </section>
  )
}

function SummaryItem({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-xs text-muted-foreground">{term}</dt>
      <dd className="text-xs font-semibold">{children}</dd>
    </div>
  )
}

export function PrintPreparation({
  settings,
  document,
  onPrint,
  busy,
  error,
}: PrintPreparationProps) {
  const [pass, setPass] = useState<PrintPass>("all")
  const [includeGuide, setIncludeGuide] = useState(false)
  const sheets = useMemo(
    () => createPrintPlan(document, settings, pass, includeGuide),
    [document, settings, pass, includeGuide],
  )
  const { paper, layout } = document.pageLayout
  const cutFold = layout === "four-up"
  return (
    <div
      data-slot="print-preparation"
      className="grid lg:min-h-[548px] lg:grid-cols-[420px_minmax(0,1fr)]"
    >
      <fieldset className="flex min-w-0 flex-col gap-4 p-5" disabled={busy}>
        <dl className="grid grid-cols-2 gap-3 rounded-lg border bg-card p-3.5">
          <SummaryItem term="Paper sheet">
            {getPaperSize(settings.paper).sheetName}, {formatMillimeters(paper.width)} ×{" "}
            {formatMillimeters(paper.height)} mm
          </SummaryItem>
          <SummaryItem term="Finished page">
            {document.pageName}, {formatMillimeters(document.pageSize.width)} ×{" "}
            {formatMillimeters(document.pageSize.height)} mm
          </SummaryItem>
          <SummaryItem term="Notebook">
            {document.totalPages} pages · {document.sides.length / 2} printer sheets
            {cutFold && ` · ${document.sides.length} folded sheets`}
          </SummaryItem>
          <div className="grid min-w-0 gap-0.5">
            <dt className="text-xs text-muted-foreground">This output</dt>
            <dd className="text-xs font-semibold" aria-live="polite">
              {sheets.length} sides
              {sheets.some((sheet) => sheet.side === "punch-guide") ? " · includes guide" : ""}
            </dd>
          </div>
        </dl>
        <div className="grid gap-1.5">
          <label htmlFor="print-pass" className="text-xs font-semibold">
            Print pass
          </label>
          <SelectControl
            id="print-pass"
            value={pass}
            onChange={(value) => setPass(value as PrintPass)}
            options={{
              all: "All sides · PDF or automatic duplex",
              fronts: "Fronts only · manual duplex",
              backs: "Backs · same order",
              "backs-reversed": "Backs · reversed order",
              ...(document.guide ? { guide: "Punch guide only" } : {}),
            }}
          />
        </div>
        {document.guide && pass === "all" && (
          <CheckboxField
            checked={includeGuide}
            onChange={setIncludeGuide}
            title="Append separate punch guide"
            description="Adds one output side after the notebook. You can instead print the guide separately using Punch guide only."
          />
        )}
        {document.guide && pass !== "all" && pass !== "guide" && (
          <p className="text-xs text-muted-foreground">
            The punch guide is excluded from manual duplex passes. Print it separately with Punch
            guide only.
          </p>
        )}
        <PrintSteps settings={settings} pass={pass} cutFold={cutFold} />
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        <div className="mt-auto grid gap-1.5 pt-2">
          <Button
            type="button"
            className="w-full lg:h-10 lg:text-[13px]"
            disabled={busy}
            aria-describedby="print-open-hint"
            onClick={() => onPrint(pass, includeGuide)}
          >
            <Printer />
            {busy ? "Preparing pages…" : "Open print dialog"}
          </Button>
          <p id="print-open-hint" className="text-center text-xs text-muted-foreground">
            Fold opens your browser’s print dialog. Print directly or choose Save as PDF there.
          </p>
        </div>
      </fieldset>
      <SheetPreview key={`${pass}-${includeGuide}`} document={document} sheets={sheets} />
    </div>
  )
}
