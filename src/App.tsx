import { BookOpen, Settings2, SlidersHorizontal } from "lucide-react"
import {
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { BookSetup } from "@/components/book-setup"
import { PageNavigator } from "@/components/page-navigator"
import { PageProperties } from "@/components/page-properties"
import { Preview } from "@/components/preview"
import { PrintDocument } from "@/components/print-document"
import { PrintPreparation } from "@/components/print-preparation"
import { ProjectsPanel } from "@/components/projects"
import { usePageSelection } from "@/components/use-page-selection"
import { WorkspaceDialog } from "@/components/workspace-dialog"
import { WorkspaceHeader, type WorkspaceView } from "@/components/workspace-header"
import { ensureArtworkLoaded } from "@/lib/artwork-assets"
import type { Workspace } from "@/lib/editor-history"
import { ensurePageNumberFontsLoaded } from "@/lib/font-loading"
import { type Binding, getPrintPages, type PrintPass } from "@/lib/imposition"
import { createNotebookDocument, type NotebookDocument } from "@/lib/notebook-document"
import type { PunchHolePlacement } from "@/lib/punch-holes"
import type { Settings } from "@/lib/settings"
import { useWorkspace } from "@/lib/use-workspace"

type PrintSnapshot = {
  document: NotebookDocument
  settings: Settings
  pass: PrintPass
  includeGuide: boolean
}
type MobilePanel = "pages" | "edit" | "setup"

const SHEET_MIN = 30
const SHEET_MAX = 65
const bindingSummary: Record<Binding, string> = {
  coptic: "Coptic",
  saddle: "saddle stitch",
  yotsume: "Japanese stab",
}

function usePrintExport(settings: Settings, notebook: NotebookDocument) {
  const [snapshot, setSnapshot] = useState<PrintSnapshot | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)
  useEffect(() => {
    if (!snapshot) return
    const clear = () => setSnapshot(null)
    const frame = requestAnimationFrame(() => window.print())
    window.addEventListener("afterprint", clear, { once: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("afterprint", clear)
    }
  }, [snapshot])
  async function print(pass: PrintPass, includeGuide: boolean) {
    const request = ++requestId.current
    setBusy(true)
    setError(null)
    try {
      const pages = getPrintPages(notebook.sides, pass)
      await Promise.all([
        ensureArtworkLoaded(settings.artwork, pages),
        ensurePageNumberFontsLoaded(window.document.fonts, settings, pages),
      ])
      if (request === requestId.current)
        setSnapshot({ document: notebook, settings, pass, includeGuide })
    } catch (error) {
      if (request === requestId.current)
        setError(
          error instanceof Error
            ? `${error.message}. Printing was cancelled.`
            : "Could not prepare pages. Printing was cancelled.",
        )
    } finally {
      if (request === requestId.current) setBusy(false)
    }
  }
  function cancel() {
    requestId.current++
    setSnapshot(null)
    setBusy(false)
    setError(null)
  }
  return { snapshot, busy, error, print, cancel }
}

function MobileNavigation({
  active,
  onChange,
}: {
  active: MobilePanel
  onChange: (panel: MobilePanel) => void
}) {
  return (
    <nav className="mobile-workspace-nav" aria-label="Workspace panels">
      {(
        [
          { value: "pages", label: "Pages", icon: BookOpen },
          { value: "edit", label: "Edit", icon: SlidersHorizontal },
          { value: "setup", label: "Setup", icon: Settings2 },
        ] as const
      ).map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={active === value}
          onClick={() => onChange(value)}
        >
          <Icon aria-hidden="true" />
          {label}
        </button>
      ))}
    </nav>
  )
}

function clampSheet(value: number) {
  return Math.round(Math.min(SHEET_MAX, Math.max(SHEET_MIN, value)))
}

const sheetKeySteps: Record<string, (value: number) => number> = {
  ArrowUp: (value) => value + 5,
  ArrowRight: (value) => value + 5,
  ArrowDown: (value) => value - 5,
  ArrowLeft: (value) => value - 5,
  PageUp: (value) => value + 10,
  PageDown: (value) => value - 10,
  Home: () => SHEET_MIN,
  End: () => SHEET_MAX,
}

function SheetHandle({
  value,
  onChange,
  gridRef,
}: {
  value: number
  onChange: (value: number) => void
  gridRef: RefObject<HTMLDivElement | null>
}) {
  function resize(event: PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const grid = gridRef.current?.getBoundingClientRect()
    if (!grid || grid.height === 0) return
    onChange(clampSheet(((grid.bottom - event.clientY) / grid.height) * 100))
  }
  return (
    <div
      className="mobile-sheet-handle"
      role="slider"
      tabIndex={0}
      aria-label="Panel height"
      aria-orientation="vertical"
      aria-valuemin={SHEET_MIN}
      aria-valuemax={SHEET_MAX}
      aria-valuenow={value}
      aria-valuetext={`${value}% of the screen`}
      title="Drag to resize the panel"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        resize(event)
      }}
      onPointerMove={resize}
      onKeyDown={(event) => {
        const step = sheetKeySteps[event.key]
        if (!step) return
        event.preventDefault()
        onChange(clampSheet(step(value)))
      }}
    />
  )
}

function WorkspaceNotice({
  error,
  recovery,
  onDismiss,
}: {
  error: string
  recovery: string
  onDismiss: () => void
}) {
  if (error)
    return (
      <p role="alert" className="workspace-notice text-destructive">
        {error}
      </p>
    )
  if (!recovery) return null
  return (
    <div className="workspace-notice">
      <p role="status">{recovery}</p>
      <button type="button" onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  )
}

type Dialog = "setup" | "projects" | "print" | null

function isModal(dialog: Dialog) {
  return dialog === "projects" || dialog === "print"
}

function historyAction(event: KeyboardEvent): "undo" | "redo" | null {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return null
  const key = event.key.toLowerCase()
  if (key === "y" || (key === "z" && event.shiftKey)) return "redo"
  return key === "z" ? "undo" : null
}

function isTextEntry(target: EventTarget) {
  return (
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLInputElement && !["checkbox", "radio"].includes(target.type))
  )
}

/** Groups typing into one undo step, and handles the undo and redo shortcuts. Off while a modal is open. */
function historyHandlers(workspace: ReturnType<typeof useWorkspace>, modal: boolean) {
  return {
    focusEdit(event: FocusEvent) {
      if (!modal && isTextEntry(event.target)) workspace.beginEdit()
    },
    undoShortcut(event: KeyboardEvent) {
      const action = modal ? null : historyAction(event)
      if (!action) return
      event.preventDefault()
      ;(action === "redo" ? workspace.redo : workspace.undo)()
      workspace.beginEdit()
    },
  }
}

/** The open dialog: Notebook setup (from 64rem), Projects or Print / PDF. */
function WorkspaceDialogs({
  dialog,
  setup,
  settings,
  notebook,
  workspace,
  printing,
  onOpenWorkspace,
  onClose,
}: {
  dialog: Dialog
  setup: ReactNode
  settings: Settings
  notebook: NotebookDocument
  workspace: ReturnType<typeof useWorkspace>
  printing: ReturnType<typeof usePrintExport>
  onOpenWorkspace: (next: Workspace) => void
  onClose: () => void
}) {
  return (
    <>
      {dialog === "setup" && (
        <WorkspaceDialog title="Notebook setup" onClose={onClose}>
          {setup}
        </WorkspaceDialog>
      )}
      {dialog === "projects" && (
        <WorkspaceDialog title="Projects" onClose={onClose}>
          <ProjectsPanel
            settings={settings}
            name={workspace.name}
            hasChanges={workspace.hasChanges}
            onOpen={onOpenWorkspace}
            onSaved={workspace.markSaved}
          />
        </WorkspaceDialog>
      )}
      {dialog === "print" && (
        <WorkspaceDialog title="Print / PDF" className="print-dialog" onClose={onClose}>
          <PrintPreparation
            settings={settings}
            document={notebook}
            onPrint={printing.print}
            busy={printing.busy}
            error={printing.error}
          />
        </WorkspaceDialog>
      )}
    </>
  )
}

function App() {
  const workspace = useWorkspace()
  const { settings } = workspace
  const notebook = useMemo(() => createNotebookDocument(settings), [settings])
  const selection = usePageSelection(notebook.totalPages)
  const printing = usePrintExport(settings, notebook)
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>("edit")
  const [sheetHeight, setSheetHeight] = useState(48)
  const [view, setView] = useState<WorkspaceView>("page")
  const [physicalPreviewSupported] = useState(() =>
    Boolean(window.document.createElement("canvas").getContext("webgl2")),
  )
  const gridRef = useRef<HTMLDivElement>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [previewPunchGuide, setPreviewPunchGuide] = useState(false)
  const [noticeDismissed, setNoticeDismissed] = useState(false)
  const modal = isModal(dialog)
  const {
    artworkSelection,
    setArtworkSelection,
    artworkAspectRatioLocked,
    setArtworkAspectRatioLocked,
  } = selection

  function selectPages(pages: number[], currentPage: number) {
    workspace.endEdit()
    selection.select(pages, currentPage)
    setPreviewPunchGuide(false)
  }
  function changePunchHolePlacement(placement: PunchHolePlacement) {
    workspace.updateSettings("punchHolePlacement", placement)
    setPreviewPunchGuide(placement === "separate")
  }
  function openWorkspace(next: Workspace) {
    workspace.open(next)
    selectPages([1], 1)
    setDialog(null)
    setNoticeDismissed(true)
  }
  function openSetup() {
    if (window.matchMedia("(min-width: 64rem)").matches) setDialog("setup")
    else setMobilePanel("setup")
  }
  function changeView(next: WorkspaceView) {
    setPreviewPunchGuide(false)
    setView(next)
  }
  function closeDialog() {
    printing.cancel()
    setDialog(null)
  }
  const { focusEdit, undoShortcut } = historyHandlers(workspace, modal)

  const setup = (
    <BookSetup
      settings={settings}
      document={notebook}
      onSettingsChange={workspace.updateSettings}
      onPunchHolePlacementChange={changePunchHolePlacement}
    />
  )
  return (
    <>
      <section
        className="screen-app editor-app"
        aria-label="Notebook editor"
        data-mobile-panel={mobilePanel}
        onFocusCapture={focusEdit}
        onBlur={workspace.endEdit}
        onKeyDownCapture={undoShortcut}
      >
        <WorkspaceHeader
          name={workspace.name}
          onNameChange={workspace.updateName}
          saveStatus={workspace.saveStatus}
          saved={!workspace.storageError}
          view={view}
          onViewChange={changeView}
          physicalPreviewSupported={physicalPreviewSupported}
          notebookSummary={`${notebook.pageName} ${bindingSummary[settings.binding]}, ${notebook.totalPages} pages`}
          onSetup={openSetup}
          canUndo={workspace.canUndo}
          canRedo={workspace.canRedo}
          onUndo={workspace.undo}
          onRedo={workspace.redo}
          onProjects={() => setDialog("projects")}
          onPrint={() => setDialog("print")}
        />
        <WorkspaceNotice
          error={workspace.storageError}
          recovery={noticeDismissed ? "" : workspace.recoveryNotice}
          onDismiss={() => setNoticeDismissed(true)}
        />
        <div
          ref={gridRef}
          className="workspace-grid"
          style={{ "--sheet-height": `${sheetHeight}%` } as CSSProperties}
        >
          <div className="navigator-panel workspace-sheet">
            <PageNavigator
              settings={settings}
              document={notebook}
              currentPage={selection.currentPage}
              selectedPages={selection.pages}
              editingDefaults={selection.editingDefaults}
              onSelectionChange={selectPages}
              onEditDefaults={() => {
                workspace.endEdit()
                selection.editDefaults()
                setMobilePanel("edit")
              }}
            />
          </div>
          <div className="preview-panel">
            <Preview
              settings={settings}
              document={notebook}
              currentPage={selection.currentPage}
              onCurrentPageChange={(page) => selectPages([page], page)}
              previewPunchGuide={previewPunchGuide}
              onPreviewPunchGuideChange={setPreviewPunchGuide}
              artworkSelection={artworkSelection}
              onArtworkSelectionChange={setArtworkSelection}
              artworkAspectRatioLocked={artworkAspectRatioLocked}
              editingDefaults={selection.editingDefaults}
              onSettingsChange={workspace.updateSettings}
              view={view}
              onViewChange={setView}
              physicalPreviewSupported={physicalPreviewSupported}
            />
          </div>
          <SheetHandle value={sheetHeight} onChange={setSheetHeight} gridRef={gridRef} />
          <div className="inspector-panel workspace-sheet">
            <PageProperties
              settings={settings}
              currentPage={selection.currentPage}
              selectedPages={selection.pages}
              editingDefaults={selection.editingDefaults}
              pageSize={notebook.pageSize}
              onSettingsChange={workspace.updateSettings}
              artworkSelection={artworkSelection}
              onArtworkSelectionChange={setArtworkSelection}
              artworkAspectRatioLocked={artworkAspectRatioLocked}
              onArtworkAspectRatioLockChange={setArtworkAspectRatioLocked}
            />
          </div>
          {mobilePanel === "setup" && <div className="setup-panel workspace-sheet">{setup}</div>}
        </div>
        <MobileNavigation active={mobilePanel} onChange={setMobilePanel} />
        <WorkspaceDialogs
          dialog={dialog}
          setup={setup}
          settings={settings}
          notebook={notebook}
          workspace={workspace}
          printing={printing}
          onOpenWorkspace={openWorkspace}
          onClose={closeDialog}
        />
      </section>
      {printing.snapshot && <PrintDocument {...printing.snapshot} />}
    </>
  )
}

export default App
