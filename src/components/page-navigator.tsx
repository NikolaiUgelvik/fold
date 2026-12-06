import { Check, ChevronRight, Keyboard, Layers, ListChecks, MousePointerClick } from "lucide-react"
import {
  type KeyboardEvent,
  memo,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import { ChangedMarker } from "@/components/form-controls"
import { PageSvg } from "@/components/notebook-page"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { getFoldedSheetSides } from "@/lib/imposition"
import type { NotebookDocument } from "@/lib/notebook-document"
import { patternLabels, templateLabels } from "@/lib/page-labels"
import { pageRange, parsePageSelection } from "@/lib/page-selection"
import { countPageAppearanceOverrides, resolvePageAppearance, type Settings } from "@/lib/settings"
import { cn } from "@/lib/utils"

export type PageNavigatorProps = {
  settings: Settings
  document: NotebookDocument
  currentPage: number
  selectedPages: number[]
  editingDefaults: boolean
  onSelectionChange: (pages: number[], focusedPage: number) => void
  onEditDefaults: () => void
}

type SelectionGesture = {
  shiftKey?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  toggle?: boolean
}

type SelectPages = (pages: number[], focusedPage?: number) => void

function useWideLayout() {
  const query = "(min-width: 64rem)"
  const [wide, setWide] = useState(
    () => typeof window !== "undefined" && window.matchMedia(query).matches,
  )
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setWide(media.matches)
    media.addEventListener("change", update)
    update()
    return () => media.removeEventListener("change", update)
  }, [])
  return wide
}

const quickSelectionLabels = { all: "All", odd: "Odd", even: "Even" } as const

/** The line under the field: the error, or how many pages the entry selects. */
function rangeMessage(result: ReturnType<typeof parsePageSelection>) {
  if (result.error) return result.error
  const count = result.pages?.length ?? 0
  return `${count} ${count === 1 ? "page" : "pages"} in this selection`
}

const RANGE_HELP = "Use ranges, all, odd, or even. Logical page numbers."

function PageRangeSelection({
  document,
  wide,
  onSelect,
}: {
  document: NotebookDocument
  wide: boolean
  onSelect: SelectPages
}) {
  const id = useId()
  const [rangeInput, setRangeInput] = useState("")
  const [rangeSubmitted, setRangeSubmitted] = useState(false)
  const result = useMemo(
    () => parsePageSelection(rangeInput, document.totalPages),
    [rangeInput, document.totalPages],
  )
  const showRangeResult = Boolean(rangeInput.trim()) || rangeSubmitted

  return (
    <div className="grid gap-1.5">
      <div className="flex gap-2 lg:flex-col">
        <form
          className="relative min-w-0 flex-1"
          onSubmit={(event) => {
            event.preventDefault()
            setRangeSubmitted(true)
            if (result.pages) onSelect(result.pages)
          }}
        >
          <label htmlFor={`${id}-range`} className="sr-only">
            Select pages
          </label>
          <MousePointerClick
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-soft"
          />
          <Input
            id={`${id}-range`}
            className="pl-8"
            placeholder={wide ? "Select pages: 3–16, odd, all" : "3–16, odd, all"}
            enterKeyHint="go"
            title={RANGE_HELP}
            value={rangeInput}
            aria-invalid={showRangeResult && Boolean(result.error)}
            aria-describedby={`${id}-range-help`}
            onChange={(event) => {
              setRangeInput(event.target.value)
              setRangeSubmitted(false)
            }}
          />
        </form>
        <fieldset className="flex shrink-0 gap-1.5" aria-label="Quick page selection">
          {(["all", "odd", "even"] as const).map((value) => (
            <Button
              key={value}
              variant="sunk"
              size="xs"
              className="px-3 lg:flex-1"
              title={`Select ${value} pages`}
              onClick={() => {
                setRangeInput(value)
                setRangeSubmitted(true)
                const selection = parsePageSelection(value, document.totalPages)
                if (selection.pages) onSelect(selection.pages)
              }}
            >
              {quickSelectionLabels[value]}
            </Button>
          ))}
        </fieldset>
      </div>
      <p
        id={`${id}-range-help`}
        className={
          showRangeResult
            ? `text-xs ${result.error ? "text-destructive" : "text-ink-soft"}`
            : "sr-only"
        }
        aria-live="polite"
      >
        {showRangeResult ? rangeMessage(result) : RANGE_HELP}
      </p>
    </div>
  )
}

/* Grid metrics, in CSS pixels. They must match the rendered layout: rows are absolutely positioned. */
const PAD_X = 16
const GAP_X = 12
const GAP_Y = 8
const MIN_CELL = 45
const MAX_COLUMNS = 12
const NUMBER_HEIGHT = 20 // 4 px gap + 16 px number pill
const GROUP_END = 6
const UNGROUPED_TOP = 10
const OVERSCAN = 2

type PageGroup = { signature: number | null; pages: number[] }
/** `pages: null` is a Signature header row. */
type GridRow = { top: number; height: number; group: PageGroup; pages: number[] | null }

function buildGrid(groups: PageGroup[], columns: number, cellHeight: number, headerHeight: number) {
  const rows: GridRow[] = []
  const rowOfPage = new Map<number, number>()
  let top = 0
  for (const group of groups) {
    if (group.signature === null) top += UNGROUPED_TOP
    else {
      rows.push({ top, height: headerHeight, group, pages: null })
      top += headerHeight
    }
    for (let index = 0; index < group.pages.length; index += columns) {
      const pages = group.pages.slice(index, index + columns)
      const height = cellHeight + (index + columns >= group.pages.length ? GROUP_END : GAP_Y)
      for (const page of pages) rowOfPage.set(page, rows.length)
      rows.push({ top, height, group, pages })
      top += height
    }
  }
  return { rows, rowOfPage, height: top }
}

/** First row whose bottom is below `offset`. */
function findRow(rows: GridRow[], offset: number) {
  let low = 0
  let high = rows.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (rows[middle].top + rows[middle].height <= offset) low = middle + 1
    else high = middle
  }
  return low
}

/** Columns and thumbnail size for the measured list width. A width of 0 (hidden) uses safe values. */
function gridMetrics(width: number, pageSize: { width: number; height: number }, wide: boolean) {
  const inner = Math.max(0, width - PAD_X * 2)
  const columns =
    inner > 0
      ? Math.max(4, Math.min(MAX_COLUMNS, Math.floor((inner + GAP_X) / (MIN_CELL + GAP_X))))
      : 4
  const cellWidth = inner > 0 ? (inner - GAP_X * (columns - 1)) / columns : MIN_CELL
  const ratio = pageSize.width / pageSize.height
  const thumbHeight = Math.min(cellWidth / ratio, cellWidth * 2)
  const thumbWidth = Math.min(cellWidth, thumbHeight * ratio)
  return {
    columns,
    thumbWidth,
    thumbHeight,
    thumbInset: (cellWidth - thumbWidth) / 2,
    headerHeight: wide ? 34 : 44,
  }
}

type PagePreviewListProps = Pick<
  PageNavigatorProps,
  "settings" | "document" | "currentPage" | "selectedPages" | "editingDefaults"
> & {
  groups: PageGroup[]
  wide: boolean
  touchSelection: boolean
  onSelectPage: (page: number, gesture: SelectionGesture) => void
  onSelectGroup: SelectPages
}

/** Title, accessible name and override count of one thumbnail. */
function describeThumbnail(settings: Settings, page: number, current: boolean) {
  const appearance = resolvePageAppearance(settings, page)
  const customType = settings.customPages[page]?.type
  const label = customType ? templateLabels[customType] : patternLabels[appearance.pattern]
  const overrideCount = countPageAppearanceOverrides(settings.pageAppearanceOverrides, page)
  const numberText = appearance.pageNumberText
  const details = [
    `Page ${page}`,
    label,
    numberText !== String(page) && `Number: ${numberText}`,
    overrideCount > 0 && "Customized",
    current && "In preview",
  ]
    .filter(Boolean)
    .join(" · ")
  const overrides = overrideCount ? `, ${overrideCount} appearance overrides` : ""
  const ariaLabel = `Page ${page}, ${label}, displayed number ${numberText}${overrides}`
  return { details, ariaLabel, overrideCount }
}

/** Page number under a thumbnail: an Ink pill for the page in the preview, bold when selected. */
function pageNumberClassName(current: boolean, selected: boolean) {
  return cn(
    "flex h-4 min-w-4 items-center justify-center rounded-full px-1.5 text-xs leading-3.5 tabular-nums",
    current
      ? "bg-ink font-semibold text-field"
      : selected
        ? "font-semibold text-ink"
        : "text-ink-soft",
  )
}

/** Select multiple: a checkbox at the thumbnail's top-left, outside the page button. */
function ThumbnailCheckbox({
  page,
  selected,
  inset,
  onSelectPage,
}: {
  page: number
  selected: boolean
  inset: number
  onSelectPage: (page: number, gesture: SelectionGesture) => void
}) {
  return (
    <label
      className="absolute top-0 flex size-7 cursor-pointer items-center justify-center"
      style={{ left: inset }}
    >
      <input
        type="checkbox"
        className="peer size-3.5 cursor-pointer appearance-none rounded-sm border border-border-strong bg-field outline-none checked:border-ink checked:bg-ink focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1"
        checked={selected}
        onChange={() => onSelectPage(page, { toggle: true })}
        aria-label={`Select page ${page}`}
      />
      <Check
        aria-hidden="true"
        strokeWidth={3}
        className="pointer-events-none absolute size-2.5 text-field opacity-0 peer-checked:opacity-100"
      />
    </label>
  )
}

const PageThumbnail = memo(function PageThumbnail({
  settings,
  document,
  touchSelection,
  onSelectPage,
  page,
  current,
  selected,
  tabIndex,
  width,
  height,
  inset,
  onKeyDown,
  onFocus,
}: Pick<PagePreviewListProps, "settings" | "document" | "touchSelection" | "onSelectPage"> & {
  page: number
  current: boolean
  selected: boolean
  tabIndex: number
  width: number
  height: number
  inset: number
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>, page: number) => void
  onFocus: (page: number) => void
}) {
  const { details, ariaLabel, overrideCount } = describeThumbnail(settings, page, current)
  return (
    <div className="page-thumb relative min-w-0" data-selected={selected} data-focused={current}>
      <button
        type="button"
        data-page={page}
        className="page-thumb-button flex w-full flex-col items-center gap-1 rounded-sm outline-none"
        tabIndex={tabIndex}
        title={details}
        aria-pressed={selected}
        aria-current={current ? "page" : undefined}
        aria-label={ariaLabel}
        onClick={(event) => onSelectPage(page, event)}
        onKeyDown={(event) => onKeyDown(event, page)}
        onFocus={() => onFocus(page)}
      >
        <span className="relative block shrink-0" style={{ width, height }} aria-hidden="true">
          <PageSvg
            settings={settings}
            punchHoleSets={document.punchHoleSets}
            logicalPage={page}
            paperColor={settings.previewPaperColor}
            showPunchHoles={document.punchHolePages.has(page)}
            className="block h-full w-full rounded-[2px]"
          />
          <span className="page-thumb-frame pointer-events-none absolute inset-0 rounded-[2px]" />
          {overrideCount > 0 && <ChangedMarker className="absolute right-1 bottom-1" />}
        </span>
        <span className={pageNumberClassName(current, selected)} aria-hidden="true">
          {page}
        </span>
      </button>
      {touchSelection && (
        <ThumbnailCheckbox
          page={page}
          selected={selected}
          inset={inset}
          onSelectPage={onSelectPage}
        />
      )}
    </div>
  )
})

function SignatureHeader({
  group,
  height,
  onSelect,
}: {
  group: PageGroup
  height: number
  onSelect: SelectPages
}) {
  const first = group.pages[0]
  const last = group.pages[group.pages.length - 1]
  const range = first === last ? String(first) : `${first}–${last}`
  return (
    <button
      type="button"
      className="page-signature-header flex w-full items-end justify-between rounded-sm pb-2 text-xs outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
      style={{ height }}
      title={`Select Signature ${group.signature}, pages ${range}`}
      aria-label={`Select Signature ${group.signature}, pages ${range}`}
      onClick={() => onSelect(group.pages)}
    >
      <span className="font-semibold">Signature {group.signature}</span>
      <span className="text-ink-soft tabular-nums">{range}</span>
    </button>
  )
}

function modifierKeys(event: KeyboardEvent): SelectionGesture {
  return { shiftKey: event.shiftKey, ctrlKey: event.ctrlKey, metaKey: event.metaKey }
}

/** Ctrl or ⌘: add to or remove from the selection. */
function isAdditive(gesture: SelectionGesture) {
  return Boolean(gesture.ctrlKey || gesture.metaKey)
}

/** Adds the page, or removes it unless it is the last selected page. */
function toggledSelection(selectedPages: number[], page: number) {
  if (!selectedPages.includes(page)) {
    return [...selectedPages, page].sort((left, right) => left - right)
  }
  if (selectedPages.length === 1) return selectedPages
  return selectedPages.filter((selected) => selected !== page)
}

/** Shift: the range from the anchor; with Ctrl or ⌘ it is added to the selection. */
function rangeSelection(selectedPages: number[], anchor: number, page: number, additive: boolean) {
  const range = pageRange(anchor, page)
  if (!additive) return range
  return [...new Set([...selectedPages, ...range])].sort((left, right) => left - right)
}

function SignatureRow({ row, onSelect }: { row: GridRow; onSelect: SelectPages }) {
  return (
    <div className="absolute" style={{ top: row.top, left: PAD_X, right: PAD_X }}>
      <SignatureHeader group={row.group} height={row.height} onSelect={onSelect} />
    </div>
  )
}

function PageRow({
  top,
  columns,
  children,
}: {
  top: number
  columns: number
  children: ReactNode
}) {
  return (
    <div
      className="absolute grid"
      style={{
        top,
        left: PAD_X,
        right: PAD_X,
        columnGap: GAP_X,
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
      }}
    >
      {children}
    </div>
  )
}

type Grid = ReturnType<typeof buildGrid>

/** The page in the same column of the nearest page row above (-1) or below (1); Signature headers are skipped. */
function pageInAdjacentRow(grid: Grid, page: number, step: -1 | 1) {
  const from = grid.rowOfPage.get(page)
  const column = from === undefined ? -1 : (grid.rows[from].pages?.indexOf(page) ?? -1)
  if (from === undefined || column < 0) return page
  for (let index = from + step; index >= 0 && index < grid.rows.length; index += step) {
    const pages = grid.rows[index].pages
    if (pages) return pages[Math.min(column, pages.length - 1)]
  }
  return page
}

function getKeyboardPage(key: string, page: number, totalPages: number, grid: Grid) {
  switch (key) {
    case "ArrowUp":
      return pageInAdjacentRow(grid, page, -1)
    case "ArrowDown":
      return pageInAdjacentRow(grid, page, 1)
    case "ArrowLeft":
      return Math.max(1, page - 1)
    case "ArrowRight":
      return Math.min(totalPages, page + 1)
    case "Home":
      return 1
    case "End":
      return totalPages
    default:
      return null
  }
}

type PageBounds = { top: number; bottom: number }

/** Scrolls the list so the bounds show: at the nearest edge, or at the top. */
function scrollToBounds(element: HTMLElement, bounds: PageBounds, align: "nearest" | "top") {
  const viewTop = element.scrollTop
  const viewBottom = viewTop + element.clientHeight
  if (bounds.top < viewTop) element.scrollTop = bounds.top
  else if (bounds.bottom > viewBottom) {
    element.scrollTop =
      align === "top" ? bounds.top : Math.max(0, bounds.bottom - element.clientHeight)
  }
}

/** Scroll position, height and width of the list, kept up to date on resize. */
function useMeasuredViewport(viewportRef: RefObject<HTMLElement | null>) {
  const [viewport, setViewport] = useState({ top: 0, height: 0, width: 0 })
  const measure = useCallback((element: HTMLElement) => {
    setViewport({
      top: element.scrollTop,
      height: element.clientHeight,
      width: element.clientWidth,
    })
  }, [])
  useLayoutEffect(() => {
    const element = viewportRef.current
    if (!element) return
    const observer = new ResizeObserver(() => measure(element))
    observer.observe(element)
    measure(element)
    return () => observer.disconnect()
  }, [viewportRef, measure])
  return { viewport, measure }
}

/**
 * Scrolls to the current page when the selection changes. The layout is read through a ref:
 * a settings edit rebuilds the grid, and that must not scroll the list back to the current page.
 */
function useRevealCurrentPage({
  currentPage,
  selectedPages,
  editingDefaults,
  viewportRef,
  pageBounds,
  measure,
  setKeyboardPage,
}: Pick<PagePreviewListProps, "currentPage" | "selectedPages" | "editingDefaults"> & {
  viewportRef: RefObject<HTMLElement | null>
  pageBounds: (page: number) => PageBounds | null
  measure: (element: HTMLElement) => void
  setKeyboardPage: (page: number) => void
}) {
  const layout = useRef({ pageBounds, measure })
  useLayoutEffect(() => {
    layout.current = { pageBounds, measure }
  })
  useEffect(() => {
    if (editingDefaults || !selectedPages.includes(currentPage)) return
    setKeyboardPage(currentPage)
    const element = viewportRef.current
    const bounds = layout.current.pageBounds(currentPage)
    if (!element || !bounds) return
    const before = element.scrollTop
    scrollToBounds(element, bounds, "top")
    if (element.scrollTop !== before) layout.current.measure(element)
  }, [currentPage, editingDefaults, selectedPages, viewportRef, setKeyboardPage])
}

/** After a keyboard move, focuses the new page once its button is rendered. */
function useFocusKeyboardPage(
  viewportRef: RefObject<HTMLElement | null>,
  pendingFocus: RefObject<boolean>,
  keyboardPage: number,
) {
  useLayoutEffect(() => {
    if (!pendingFocus.current) return
    const button = viewportRef.current?.querySelector<HTMLButtonElement>(
      `button[data-page="${keyboardPage}"]`,
    )
    if (button) {
      button.focus({ preventScroll: true })
      pendingFocus.current = false
    }
  })
}

/**
 * Space toggles, Enter selects, Home and End move. Left and Right move one page, Up and Down
 * one row of the grid (Shift extends, Ctrl/⌘ only moves focus).
 */
function usePageKeys({
  totalPages,
  grid,
  onSelectPage,
  pendingFocus,
  setKeyboardPage,
  revealPage,
}: {
  totalPages: number
  grid: Grid
  onSelectPage: PagePreviewListProps["onSelectPage"]
  pendingFocus: RefObject<boolean>
  setKeyboardPage: (page: number) => void
  revealPage: (page: number) => void
}) {
  return useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, page: number) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault()
        onSelectPage(page, event.key === " " ? { ...modifierKeys(event), toggle: true } : event)
        return
      }
      const target = getKeyboardPage(event.key, page, totalPages, grid)
      if (target === null) return
      event.preventDefault()
      pendingFocus.current = true
      setKeyboardPage(target)
      revealPage(target)
      if (event.shiftKey || !isAdditive(event)) onSelectPage(target, event)
    },
    [totalPages, grid, onSelectPage, pendingFocus, setKeyboardPage, revealPage],
  )
}

function PagePreviewList(props: PagePreviewListProps) {
  const { settings, currentPage, document, selectedPages, editingDefaults, touchSelection } = props
  const { groups, wide, onSelectPage, onSelectGroup } = props
  const viewportRef = useRef<HTMLElement>(null)
  const pendingFocus = useRef(false)
  const [keyboardPage, setKeyboardPage] = useState(currentPage)
  const selected = useMemo(() => new Set(selectedPages), [selectedPages])
  const { viewport, measure } = useMeasuredViewport(viewportRef)

  const { columns, thumbWidth, thumbHeight, thumbInset, headerHeight } = gridMetrics(
    viewport.width,
    document.pageSize,
    wide,
  )
  const grid = useMemo(
    () => buildGrid(groups, columns, thumbHeight + NUMBER_HEIGHT, headerHeight),
    [groups, columns, thumbHeight, headerHeight],
  )

  const startRow = Math.max(0, findRow(grid.rows, viewport.top) - OVERSCAN)
  const endRow = Math.min(
    grid.rows.length,
    findRow(grid.rows, viewport.top + viewport.height) + 1 + OVERSCAN,
  )
  const renderedRows = grid.rows.slice(startRow, endRow)
  const renderedPages = renderedRows.flatMap((row) => row.pages ?? [])
  const tabPage = renderedPages.includes(keyboardPage) ? keyboardPage : renderedPages[0]

  const pageBounds = useCallback(
    (page: number) => {
      const row = grid.rows[grid.rowOfPage.get(page) ?? -1]
      return row ? { top: row.top, bottom: row.top + row.height } : null
    },
    [grid],
  )

  const revealPage = useCallback(
    (page: number) => {
      const element = viewportRef.current
      const bounds = pageBounds(page)
      if (!element || !bounds) return
      scrollToBounds(element, bounds, "nearest")
      measure(element)
    },
    [pageBounds, measure],
  )

  useRevealCurrentPage({ ...props, viewportRef, pageBounds, measure, setKeyboardPage })
  useFocusKeyboardPage(viewportRef, pendingFocus, keyboardPage)
  const handleKeyDown = usePageKeys({
    totalPages: document.totalPages,
    grid,
    onSelectPage,
    pendingFocus,
    setKeyboardPage,
    revealPage,
  })

  return (
    <section
      ref={viewportRef}
      className="page-navigator-list min-h-0 flex-1 overflow-y-auto overscroll-contain border-t"
      aria-label="Notebook page previews"
      onScroll={(event) => measure(event.currentTarget)}
    >
      <div className="relative" style={{ height: grid.height }}>
        {renderedRows.map((row) =>
          row.pages === null ? (
            <SignatureRow
              key={`signature-${row.group.signature}`}
              row={row}
              onSelect={onSelectGroup}
            />
          ) : (
            <PageRow key={`pages-${row.pages[0]}`} top={row.top} columns={columns}>
              {row.pages.map((page) => (
                <PageThumbnail
                  key={page}
                  settings={settings}
                  document={document}
                  touchSelection={touchSelection}
                  onSelectPage={onSelectPage}
                  page={page}
                  current={currentPage === page}
                  selected={!editingDefaults && selected.has(page)}
                  tabIndex={page === tabPage ? 0 : -1}
                  width={thumbWidth}
                  height={thumbHeight}
                  inset={thumbInset}
                  onKeyDown={handleKeyDown}
                  onFocus={setKeyboardPage}
                />
              ))}
            </PageRow>
          ),
        )}
      </div>
    </section>
  )
}

function isContiguousCover(groups: PageGroup[], totalPages: number) {
  let next = 1
  for (const group of groups) {
    for (const page of group.pages) {
      if (page !== next) return false
      next += 1
    }
  }
  return next === totalPages + 1
}

/** Coptic: one group per signature when they cover pages 1 to N in order. Otherwise one group. */
function signatureGroups(binding: Settings["binding"], document: NotebookDocument): PageGroup[] {
  const totalPages = document.totalPages
  if (binding === "coptic") {
    const signatures = new Map<number, Set<number>>()
    for (const side of document.sides.flatMap(getFoldedSheetSides)) {
      const pages = signatures.get(side.signature) ?? new Set<number>()
      for (const page of side.pages) pages.add(page)
      signatures.set(side.signature, pages)
    }
    const grouped = [...signatures]
      .sort(([left], [right]) => left - right)
      .map(([signature, pages]) => ({
        signature,
        pages: [...pages].sort((left, right) => left - right),
      }))
    if (isContiguousCover(grouped, totalPages)) return grouped
  }
  return [{ signature: null, pages: totalPages > 0 ? pageRange(1, totalPages) : [] }]
}

/** Click, Shift, Ctrl/⌘ and Select multiple gestures. The range anchor follows the focused page. */
function useSelectionGestures({
  currentPage,
  selectedPages,
  editingDefaults,
  touchSelection,
  totalPages,
  onSelectionChange,
}: Pick<
  PageNavigatorProps,
  "currentPage" | "selectedPages" | "editingDefaults" | "onSelectionChange"
> & { touchSelection: boolean; totalPages: number }) {
  const anchor = useRef(currentPage)
  const lastFocusedPage = useRef(currentPage)

  useEffect(() => {
    if (lastFocusedPage.current !== currentPage) anchor.current = currentPage
    lastFocusedPage.current = currentPage
  }, [currentPage])

  function selectPages(
    pages: number[],
    focusedPage = pages.includes(currentPage) ? currentPage : pages[0],
  ) {
    if (focusedPage === undefined) return
    anchor.current = focusedPage
    lastFocusedPage.current = focusedPage
    onSelectionChange(pages, focusedPage)
  }

  const selectPage = (page: number, gesture: SelectionGesture) => {
    const rangeAnchor = Math.max(1, Math.min(totalPages, anchor.current))
    const additive = isAdditive(gesture)
    if (gesture.shiftKey) {
      const pages = rangeSelection(selectedPages, rangeAnchor, page, additive)
      lastFocusedPage.current = page
      onSelectionChange(pages, page)
      return
    }
    if (!editingDefaults && (gesture.toggle || additive || touchSelection)) {
      const pages = toggledSelection(selectedPages, page)
      selectPages(pages, pages.includes(page) ? page : undefined)
      return
    }
    selectPages([page], page)
  }

  const latestSelectPage = useRef(selectPage)
  const latestSelectPages = useRef(selectPages)
  useLayoutEffect(() => {
    latestSelectPage.current = selectPage
    latestSelectPages.current = selectPages
  })
  const onSelectPage = useCallback(
    (page: number, gesture: SelectionGesture) => latestSelectPage.current(page, gesture),
    [],
  )
  const onSelectGroup = useCallback<SelectPages>(
    (pages, focusedPage) => latestSelectPages.current(pages, focusedPage),
    [],
  )

  return { selectPages, onSelectPage, onSelectGroup }
}

export function PageNavigator(props: PageNavigatorProps) {
  const { settings, document, currentPage, selectedPages, editingDefaults, onSelectionChange } =
    props
  const wide = useWideLayout()
  const [touchSelection, setTouchSelection] = useState(false)
  const groups = useMemo(
    () => signatureGroups(settings.binding, document),
    [settings.binding, document],
  )

  const { selectPages, onSelectPage, onSelectGroup } = useSelectionGestures({
    currentPage,
    selectedPages,
    editingDefaults,
    touchSelection,
    totalPages: document.totalPages,
    onSelectionChange,
  })

  const shortcutHelp = touchSelection
    ? "Tap pages or checkboxes. At least one page stays selected."
    : "Shift selects a range. Ctrl/⌘ toggles. Arrows navigate; Space toggles."

  return (
    <section className="page-navigator flex h-full min-h-0 min-w-0 flex-col" aria-label="Pages">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4 lg:h-11">
        <h2 className="text-base font-semibold lg:text-[13px]">
          Pages{" "}
          <span className="font-normal text-ink-soft tabular-nums">{document.totalPages}</span>
        </h2>
        <Button
          variant="outline"
          size="sm"
          className="lg:w-7 lg:border-transparent lg:bg-transparent lg:px-0"
          title={
            touchSelection
              ? "Done selecting: pages select one at a time"
              : "Select multiple pages with checkboxes"
          }
          aria-pressed={touchSelection}
          onClick={() => setTouchSelection(!touchSelection)}
        >
          <ListChecks aria-hidden="true" />
          <span className="lg:sr-only">Select multiple</span>
        </Button>
      </div>
      <div className="shrink-0 px-4 pb-3">
        <PageRangeSelection document={document} wide={wide} onSelect={selectPages} />
      </div>
      <div className="shrink-0 px-4 pb-3 lg:px-2 lg:pb-2">
        <Button
          variant="outline"
          className="w-full justify-start gap-2 px-2.5 lg:h-9 lg:border-transparent lg:bg-transparent lg:px-2"
          aria-pressed={editingDefaults}
          title="Edit the values that every page uses"
          onClick={props.onEditDefaults}
        >
          <Layers aria-hidden="true" />
          <span className="flex-1 text-left">Notebook defaults</span>
          <span className="font-normal text-ink-soft">all pages</span>
          <ChevronRight aria-hidden="true" className="text-ink-soft lg:hidden" />
        </Button>
      </div>
      <PagePreviewList
        {...props}
        groups={groups}
        wide={wide}
        touchSelection={touchSelection}
        onSelectPage={onSelectPage}
        onSelectGroup={onSelectGroup}
      />
      <div className="page-navigator-footer flex h-8 shrink-0 items-center justify-between gap-2 border-t px-4 text-xs text-ink-soft max-lg:sr-only">
        <p className="page-selection-status truncate" aria-live="polite">
          {editingDefaults
            ? "Editing notebook defaults"
            : `${selectedPages.length} ${selectedPages.length === 1 ? "page" : "pages"} selected`}
        </p>
        <span className="inline-flex shrink-0 cursor-help" title={shortcutHelp}>
          <Keyboard aria-hidden="true" className="size-3.5" />
          <span className="sr-only">{shortcutHelp}</span>
        </span>
      </div>
    </section>
  )
}
