import { BookOpen, Box, ChevronLeft, ChevronRight, File, Maximize, Minus, Plus } from "lucide-react"
import { lazy, type RefObject, Suspense, useId, useLayoutEffect, useRef, useState } from "react"

import {
  EditableArtworkPage,
  type EditableArtworkPageProps,
} from "@/components/editable-artwork-page"
import { PageSvg } from "@/components/notebook-page"
import { PageInputError } from "@/components/page-input-error"
import { PillButton, PillDivider, parsePageJump } from "@/components/preview-pill"
import { Input } from "@/components/ui/input"
import { SegmentedControl } from "@/components/ui/tabs"
import { isFoldedBinding } from "@/lib/imposition"
import type { NotebookDocument } from "@/lib/notebook-document"
import { createPunchGuideViewModel } from "@/lib/notebook-document"
import { formatMillimeters } from "@/lib/paper"
import { type MaterialPresetId, readingPages, stepPage } from "@/lib/physical-preview"
import type { Settings } from "@/lib/settings"

const PhysicalDesignPreview = lazy(() =>
  import("@/components/physical-design-preview").then(({ PhysicalDesignPreview }) => ({
    default: PhysicalDesignPreview,
  })),
)

export type PreviewProps = {
  settings: Settings
  document: NotebookDocument
  currentPage: number
  onCurrentPageChange: (page: number) => void
  previewPunchGuide: boolean
  onPreviewPunchGuideChange: (shown: boolean) => void
  /** View mode, owned by App so the top bar can switch it. */
  view: PreviewMode
  onViewChange: (view: PreviewMode) => void
  /** WebGL 2 support, detected once in App. */
  physicalPreviewSupported: boolean
} & Pick<
  EditableArtworkPageProps,
  | "editingDefaults"
  | "artworkSelection"
  | "onArtworkSelectionChange"
  | "artworkAspectRatioLocked"
  | "onSettingsChange"
>

export type PreviewMode = "page" | "spread" | "physical"

type PreviewToolbarProps = PreviewProps & {
  zoom: number
  onZoomChange: (zoom: number) => void
  mode: PreviewMode
  onModeChange: (mode: PreviewMode) => void
}

/** Below 64rem only: the top bar holds the view switch from 64rem. */
function MobilePreviewModeSwitch({
  mode,
  physicalPreviewSupported,
  onModeChange,
  onPreviewPunchGuideChange,
}: Pick<
  PreviewToolbarProps,
  "mode" | "physicalPreviewSupported" | "onModeChange" | "onPreviewPunchGuideChange"
>) {
  return (
    <div className="preview-mode-switch absolute top-2 left-2 z-10 lg:hidden">
      <SegmentedControl
        ariaLabel="Preview mode"
        tone="dark"
        className="h-11 w-auto bg-toolbar"
        itemClassName="w-9 px-1 text-sm sm:w-auto sm:px-3"
        value={mode}
        onChange={(value) => {
          onPreviewPunchGuideChange(false)
          onModeChange(value)
        }}
        options={[
          {
            value: "page",
            label: (
              <>
                <File aria-hidden="true" className="sm:hidden" />
                <span className="max-sm:sr-only">Page</span>
              </>
            ),
            title: "Page",
          },
          {
            value: "spread",
            label: (
              <>
                <BookOpen aria-hidden="true" className="sm:hidden" />
                <span className="max-sm:sr-only">Spread</span>
              </>
            ),
            title: "Spread",
          },
          {
            value: "physical",
            label: (
              <>
                <Box aria-hidden="true" className="sm:hidden" />
                <span className="max-sm:sr-only">Physical</span>
              </>
            ),
            disabled: !physicalPreviewSupported,
            title: physicalPreviewSupported
              ? "Physical"
              : "Physical Design Preview requires WebGL 2",
          },
        ]}
      />
      {!physicalPreviewSupported && (
        <span className="sr-only">
          Physical Design Preview requires WebGL 2. Page and Spread previews are available.
        </span>
      )}
    </div>
  )
}

function ZoomControls({ zoom, onZoomChange }: Pick<PreviewToolbarProps, "zoom" | "onZoomChange">) {
  return (
    <div className="preview-pill-group preview-zoom-controls">
      <PillButton
        aria-label="Zoom out"
        disabled={zoom <= 50}
        onClick={() => onZoomChange(Math.max(50, zoom - 25))}
      >
        <Minus aria-hidden="true" />
      </PillButton>
      <span
        className="w-11 text-center text-xs tabular-nums text-toolbar-foreground max-lg:sr-only"
        aria-live="polite"
      >
        {zoom}%
      </span>
      <PillButton
        aria-label="Zoom in"
        disabled={zoom >= 300}
        onClick={() => onZoomChange(Math.min(300, zoom + 25))}
      >
        <Plus aria-hidden="true" />
      </PillButton>
      <PillDivider />
      <PillButton
        className="lg:px-2.5"
        aria-label="Fit preview"
        title="Reset zoom and fit to canvas"
        onClick={() => onZoomChange(100)}
      >
        <Maximize aria-hidden="true" className="size-4.5 lg:size-3.5" />
        <span className="hidden lg:inline">Fit</span>
      </PillButton>
    </div>
  )
}

/** Punch-guide switch, shown when the guide prints on a separate sheet. */
function PunchGuideToggle({
  document,
  mode,
  previewPunchGuide,
  onPreviewPunchGuideChange,
  onModeChange,
}: Pick<
  PreviewToolbarProps,
  "document" | "mode" | "previewPunchGuide" | "onPreviewPunchGuideChange" | "onModeChange"
>) {
  const guide = createPunchGuideViewModel(document, previewPunchGuide)
  return (
    <div className="preview-pill-group preview-guide-toggle">
      <PillButton
        className="px-3 lg:px-2.5"
        aria-pressed={guide.shown}
        onClick={() => {
          if (mode === "physical") onModeChange("page")
          onPreviewPunchGuideChange(!guide.shown)
        }}
      >
        {guide.toggleLabel}
      </PillButton>
    </div>
  )
}

const navigationLabels = {
  page: { previous: "Previous page", next: "Next page" },
  spread: { previous: "Previous spread", next: "Next spread" },
  physical: { previous: "Previous spread", next: "Next spread" },
}

/** Editable page number ("Go to page"), shown as the current page or spread. */
function PageNumberField({
  document,
  currentPage,
  label,
  onCurrentPageChange,
}: Pick<PreviewToolbarProps, "document" | "currentPage" | "onCurrentPageChange"> & {
  label: string
}) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const [editedPage, setEditedPage] = useState(currentPage)
  const [validation, setValidation] = useState<"blur" | "submit" | null>(null)
  const shown = draft ?? label
  const error = validation ? parsePageJump(shown, document.totalPages).error : null

  function reset() {
    setDraft(null)
    setValidation(null)
  }
  if (editedPage !== currentPage) {
    setEditedPage(currentPage)
    reset()
  }

  return (
    <form
      className="relative flex items-center gap-1 px-1 text-xs text-toolbar-foreground"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        const result = parsePageJump(draft ?? String(currentPage), document.totalPages)
        if (result.page === null) {
          setValidation("submit")
          return
        }
        reset()
        onCurrentPageChange(result.page)
        const input = event.currentTarget.querySelector("input")
        requestAnimationFrame(() => input?.select())
      }}
    >
      <div className="flex flex-col items-center gap-0.5 sm:flex-row sm:gap-1.5">
        <label htmlFor={id} className="leading-3">
          Page
        </label>
        <Input
          id={id}
          className="h-6 min-w-8 rounded border-toolbar-foreground/70 bg-toolbar-foreground/10 px-0.5 py-0 text-center text-base font-semibold tabular-nums text-toolbar-foreground focus-visible:border-toolbar-foreground focus-visible:ring-toolbar-foreground lg:h-6 lg:text-xs"
          style={{ width: `${Math.min(9.5, Math.max(2, shown.length) + 1)}ch` }}
          inputMode="numeric"
          enterKeyHint="go"
          autoComplete="off"
          required
          aria-label="Go to page"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : `${id}-total`}
          value={shown}
          onFocus={(event) => {
            setValidation(null)
            setDraft((previous) => previous ?? String(currentPage))
            const input = event.currentTarget
            requestAnimationFrame(() => input.select())
          }}
          onBlur={() => {
            if (validation === "submit") return
            if (draft?.trim() && parsePageJump(draft, document.totalPages).error)
              setValidation("blur")
            else reset()
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              reset()
              event.currentTarget.select()
            }
          }}
          onChange={(event) => {
            setDraft(event.target.value)
            setValidation(null)
          }}
        />
      </div>
      <span id={`${id}-total`} className="whitespace-nowrap max-sm:sr-only" aria-live="polite">
        <span className="sr-only">{label} </span>
        of {document.totalPages}
      </span>
      <PageInputError
        inputId={id}
        message={error}
        submitted={validation === "submit"}
        className="absolute top-full right-0 z-10 mt-2 w-48 rounded-md bg-card shadow-float has-[[data-slot=field-error]]:p-2 lg:top-auto lg:right-auto lg:bottom-full lg:left-0 lg:mt-0 lg:mb-2"
      />
    </form>
  )
}

function PreviewPageNavigation(
  props: Pick<
    PreviewToolbarProps,
    "settings" | "document" | "currentPage" | "onCurrentPageChange" | "mode"
  >,
) {
  const { settings, document, currentPage, onCurrentPageChange, mode } = props
  const readerOrder =
    mode === "spread" || (mode === "physical" && isFoldedBinding(settings.binding))
  const previousPage = stepPage(currentPage, document.totalPages, -1, readerOrder)
  const nextPage = stepPage(currentPage, document.totalPages, 1, readerOrder)
  const labels = navigationLabels[readerOrder ? mode : "page"]
  const shownPages =
    mode === "physical" ? [currentPage] : readingPages(mode, currentPage, document.totalPages)
  return (
    <div className="preview-pill-group preview-pager">
      <PillButton
        className="max-sm:min-w-8"
        aria-label={labels.previous}
        disabled={previousPage === currentPage}
        onClick={() => onCurrentPageChange(previousPage)}
      >
        <ChevronLeft aria-hidden="true" />
      </PillButton>
      <PageNumberField {...props} label={shownPages.join("–")} />
      <PillButton
        className="max-sm:min-w-8"
        aria-label={labels.next}
        disabled={nextPage === currentPage}
        onClick={() => onCurrentPageChange(nextPage)}
      >
        <ChevronRight aria-hidden="true" />
      </PillButton>
    </div>
  )
}

/** Caption under the page: page size on the left, what is shown on the right. */
function PreviewCaption({
  document,
  currentPage,
  mode,
  guideShown,
}: Pick<PreviewToolbarProps, "document" | "currentPage" | "mode"> & { guideShown: boolean }) {
  const shownPages = readingPages(mode, currentPage, document.totalPages)
  const spread = !guideShown && shownPages.length === 2
  const size = guideShown
    ? document.pageLayout.paper
    : { width: document.pageSize.width * shownPages.length, height: document.pageSize.height }
  const name = guideShown
    ? "Punch guide, separate sheet"
    : spread
      ? `${document.pageName} spread`
      : document.pageName
  const context = guideShown
    ? "Punch guide"
    : spread
      ? `Pages ${shownPages.join("–")} of ${document.totalPages}`
      : `Page ${currentPage} of ${document.totalPages}`
  return (
    <p className="preview-caption">
      <span className="truncate">
        {name}, {formatMillimeters(size.width)} × {formatMillimeters(size.height)} mm
      </span>
      <span className="shrink-0">{context}</span>
    </p>
  )
}

/** Reads the canvas padding so Fit leaves room for the rulers, caption and toolbars. */
function usePreviewViewport() {
  const viewportRef = useRef<HTMLElement>(null)
  const [availableSize, setAvailableSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const element = viewportRef.current
    if (!element) return
    const measure = () => {
      const style = getComputedStyle(element)
      const paddingX = Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight)
      const paddingY = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom)
      setAvailableSize({
        width: Math.max(0, element.clientWidth - paddingX),
        height: Math.max(0, element.clientHeight - paddingY),
      })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [])
  return { viewportRef, availableSize }
}

const RULER_SIZE = 20
const GRID_MM = 10
const LABEL_MM = 50

/**
 * Mat grid (10 mm, CSS background on the canvas) and the desktop rulers (one SVG).
 * Both start at the page origin and follow the zoom scale.
 */
function CanvasGuides({
  canvasRef,
  pageRef,
  pixelsPerMm,
}: {
  canvasRef: RefObject<HTMLElement | null>
  pageRef: RefObject<HTMLElement | null>
  pixelsPerMm: number
}) {
  const [frame, setFrame] = useState({ x: 0, y: 0, width: 0, height: 0 })
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const page = pageRef.current
    if (!canvas || !page) return
    let pending = 0
    const update = () => {
      pending = 0
      const canvasBox = canvas.getBoundingClientRect()
      const pageBox = page.getBoundingClientRect()
      const x = pageBox.left - canvasBox.left
      const y = pageBox.top - canvasBox.top
      canvas.style.setProperty("--grid-x", `${x}px`)
      canvas.style.setProperty("--grid-y", `${y}px`)
      setFrame({ x, y, width: canvas.clientWidth, height: canvas.clientHeight })
    }
    const schedule = () => {
      if (!pending) pending = requestAnimationFrame(update)
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(canvas)
    observer.observe(page)
    canvas.addEventListener("scroll", schedule, { passive: true })
    update()
    return () => {
      cancelAnimationFrame(pending)
      observer.disconnect()
      canvas.removeEventListener("scroll", schedule)
    }
  }, [canvasRef, pageRef])

  const step = pixelsPerMm * GRID_MM >= 4 ? GRID_MM : LABEL_MM
  const stepPx = pixelsPerMm * step
  useLayoutEffect(() => {
    canvasRef.current?.style.setProperty("--grid-step", `${stepPx}px`)
  }, [canvasRef, stepPx])

  if (!stepPx || !frame.width) return null
  const ticks = (origin: number, length: number) => {
    const positions: number[] = []
    for (let k = Math.ceil((RULER_SIZE - origin) / stepPx); origin + k * stepPx < length; k++) {
      positions.push(Math.round(origin + k * stepPx) + 0.5)
    }
    return positions
  }
  const labels = (origin: number, length: number) => {
    const values: { mm: number; at: number }[] = []
    const labelPx = pixelsPerMm * LABEL_MM
    for (let k = Math.max(0, Math.ceil((RULER_SIZE - origin) / labelPx)); ; k++) {
      const at = origin + k * labelPx
      if (at >= length) break
      values.push({ mm: k * LABEL_MM, at })
    }
    return values
  }
  const path =
    ticks(frame.x, frame.width)
      .map((x) => `M${x} 14V${RULER_SIZE}`)
      .join("") +
    ticks(frame.y, frame.height)
      .map((y) => `M14 ${y}H${RULER_SIZE}`)
      .join("")
  return (
    <svg
      aria-hidden="true"
      className="preview-rulers"
      width={frame.width}
      height={frame.height}
      viewBox={`0 0 ${frame.width} ${frame.height}`}
    >
      <rect width={frame.width} height={RULER_SIZE} fill="var(--mat-deep)" />
      <rect width={RULER_SIZE} height={frame.height} fill="var(--mat-deep)" />
      <path d={path} stroke="var(--mark)" strokeOpacity={0.75} strokeWidth={1} />
      <g fill="var(--mat-ink)" fontSize={9}>
        {labels(frame.x, frame.width).map(({ mm, at }) => (
          <text key={`x${mm}`} x={at + 3} y={11}>
            {mm}
          </text>
        ))}
        {labels(frame.y, frame.height).map(({ mm, at }) => (
          <text key={`y${mm}`} x={2} y={at + 12}>
            {mm}
          </text>
        ))}
      </g>
    </svg>
  )
}

function PunchGuidePreview({
  document,
  punchGuide,
  paperColor,
  ariaLabel,
}: Pick<PreviewProps, "document"> & {
  punchGuide: NonNullable<NotebookDocument["guide"]>
  paperColor: Settings["previewPaperColor"]
  ariaLabel: string | undefined
}) {
  const layout = document.pageLayout.layout
  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className={`print-sheet-preview grid h-full w-full overflow-hidden bg-paper ${layout === "stacked" ? "grid-rows-2 divide-y" : layout === "side-by-side" ? "grid-cols-2 divide-x" : "grid-cols-1"}`}
      data-layout={layout}
      data-divider={layout === "four-up" && punchGuide.settings.pageDivider ? "on" : "off"}
    >
      {punchGuide.pages.map((page) => (
        <div className="min-h-0 min-w-0 overflow-hidden" key={page}>
          <PageSvg
            settings={punchGuide.settings}
            punchHoleSets={document.punchHoleSets}
            logicalPage={page}
            paperColor={paperColor}
            showPunchHoles
            className="block h-full w-full"
          />
        </div>
      ))}
    </div>
  )
}

function previewPages(
  mode: PreviewMode,
  currentPage: number,
  totalPages: number,
  settings: Settings,
) {
  const pages = readingPages(mode, currentPage, totalPages)
  return settings.binding === "yotsume" && settings.bindingEdge === "right"
    ? pages.toReversed()
    : pages
}

function FlatPreview({
  settings,
  document,
  currentPage,
  previewPunchGuide,
  mode,
  zoom,
  editingDefaults,
  artworkSelection,
  onArtworkSelectionChange,
  artworkAspectRatioLocked,
  onSettingsChange,
}: Pick<
  PreviewToolbarProps,
  | "settings"
  | "document"
  | "currentPage"
  | "previewPunchGuide"
  | "mode"
  | "zoom"
  | "editingDefaults"
  | "artworkSelection"
  | "onArtworkSelectionChange"
  | "artworkAspectRatioLocked"
  | "onSettingsChange"
>) {
  const { viewportRef, availableSize } = usePreviewViewport()
  const pageRef = useRef<HTMLDivElement>(null)
  const guide = createPunchGuideViewModel(document, previewPunchGuide)
  const punchGuide = guide.guide
  const pages = previewPages(mode, currentPage, document.totalPages, settings)
  const dimensions = guide.shown
    ? document.pageLayout.paper
    : { width: document.pageSize.width * pages.length, height: document.pageSize.height }
  const scale =
    (Math.min(availableSize.width / dimensions.width, availableSize.height / dimensions.height) *
      zoom) /
    100

  return (
    <>
      <section
        ref={viewportRef}
        className="preview-canvas flex min-h-0 min-w-0 flex-1 overflow-auto focus-visible:-outline-offset-3 focus-visible:outline-2 focus-visible:outline-toolbar-foreground"
        tabIndex={zoom > 100 ? 0 : undefined}
        aria-label="Preview canvas"
      >
        <div
          ref={pageRef}
          className="preview-page-size relative m-auto flex shrink-0 shadow-paper"
          style={{ width: dimensions.width * scale, height: dimensions.height * scale }}
        >
          {guide.shown && punchGuide ? (
            <PunchGuidePreview
              document={document}
              punchGuide={punchGuide}
              paperColor={settings.previewPaperColor}
              ariaLabel={guide.ariaLabel}
            />
          ) : (
            pages.map((page) => (
              <div
                className="h-full min-w-0 flex-1 not-first:border-l not-first:border-line"
                key={page}
              >
                <EditableArtworkPage
                  key={`${currentPage}:${editingDefaults}`}
                  interactive={page === currentPage}
                  pixelsPerMm={scale}
                  editingDefaults={editingDefaults}
                  artworkSelection={artworkSelection}
                  onArtworkSelectionChange={onArtworkSelectionChange}
                  artworkAspectRatioLocked={artworkAspectRatioLocked}
                  onSettingsChange={onSettingsChange}
                  settings={settings}
                  punchHoleSets={document.punchHoleSets}
                  logicalPage={page}
                  paperColor={settings.previewPaperColor}
                  showPunchHoles={document.punchHolePages.has(page)}
                  className="block h-full w-full"
                  ariaLabel={
                    mode === "spread"
                      ? `Notebook spread preview, page ${page}`
                      : "Notebook page preview"
                  }
                />
              </div>
            ))
          )}
          <PreviewCaption
            document={document}
            currentPage={currentPage}
            mode={mode}
            guideShown={guide.shown}
          />
        </div>
      </section>
      <CanvasGuides canvasRef={viewportRef} pageRef={pageRef} pixelsPerMm={scale} />
    </>
  )
}

export function Preview(props: PreviewProps) {
  const { view: mode, onViewChange: setMode } = props
  const [zoom, setZoom] = useState(100)
  const [materialPreset, setMaterialPreset] = useState<MaterialPresetId>("everyday")
  const [opening, setOpening] = useState(65)
  const toolbarProps: PreviewToolbarProps = {
    ...props,
    zoom,
    onZoomChange: setZoom,
    mode,
    onModeChange: setMode,
  }
  const guideShown = createPunchGuideViewModel(props.document, props.previewPunchGuide).shown
  const pager = guideShown ? null : <PreviewPageNavigation {...toolbarProps} />
  const guideToggle =
    props.settings.punchHolePlacement === "separate" ? <PunchGuideToggle {...toolbarProps} /> : null
  return (
    <section
      aria-label="Notebook preview"
      className="preview-workspace relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-mat"
      data-view={mode}
    >
      <MobilePreviewModeSwitch {...toolbarProps} />
      {mode === "physical" ? (
        <Suspense
          fallback={
            <div
              className="flex min-h-0 flex-1 items-center justify-center bg-mat-deep text-xs text-mat-ink"
              role="status"
            >
              Loading Physical Design Preview…
            </div>
          }
        >
          <PhysicalDesignPreview
            settings={props.settings}
            document={props.document}
            currentPage={props.currentPage}
            onCurrentPageChange={props.onCurrentPageChange}
            materialPreset={materialPreset}
            opening={opening}
            onMaterialPresetChange={setMaterialPreset}
            onOpeningChange={setOpening}
            pager={pager}
            extraControls={guideToggle}
          />
        </Suspense>
      ) : (
        <>
          <FlatPreview {...toolbarProps} />
          <div className="preview-dock">
            <div className="preview-pill">
              {pager}
              {pager && <PillDivider />}
              <ZoomControls zoom={zoom} onZoomChange={setZoom} />
              {guideToggle && <PillDivider />}
              {guideToggle}
            </div>
          </div>
        </>
      )}
    </section>
  )
}
