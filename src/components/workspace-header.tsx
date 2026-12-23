import { Check, FolderOpen, Printer, Redo2, Settings2, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SegmentedControl } from "@/components/ui/tabs"
import { PROJECT_NAME_MAX } from "@/lib/project-storage"

export type WorkspaceView = "page" | "spread" | "physical"

const physicalUnsupported = "Physical Design Preview requires WebGL 2"

function FoldMark() {
  return (
    <svg
      viewBox="0 0 22 22"
      aria-hidden="true"
      className="size-6 shrink-0 rounded-md bg-brand text-brand-foreground lg:size-5.5"
    >
      <path
        d="M6.5 5 H12.5 L15.5 8 V17 H6.5 Z M12.5 5 V8 H15.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Divider() {
  return <span aria-hidden="true" className="hidden h-5 w-px shrink-0 border-l lg:block" />
}

export function WorkspaceHeader({
  name,
  onNameChange,
  saveStatus,
  saved,
  view,
  onViewChange,
  physicalPreviewSupported,
  notebookSummary,
  onSetup,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onProjects,
  onPrint,
}: {
  name: string
  onNameChange: (name: string) => void
  saveStatus: string
  saved: boolean
  view: WorkspaceView
  onViewChange: (view: WorkspaceView) => void
  physicalPreviewSupported: boolean
  notebookSummary: string
  onSetup: () => void
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onProjects: () => void
  onPrint: () => void
}) {
  return (
    <header className="workspace-header flex h-13 shrink-0 items-center gap-1 border-b bg-bar px-2 text-foreground sm:px-3 lg:grid lg:h-12 lg:grid-cols-workspace-header lg:gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-3">
        <div className="flex shrink-0 items-center lg:pl-1">
          <FoldMark />
        </div>
        <h1 className="sr-only text-base leading-5 font-bold lg:not-sr-only">Fold</h1>
        <Divider />
        <div className="min-w-0 flex-1">
          <label
            htmlFor="workspace-name"
            className="block px-1 text-xs leading-3.5 text-muted-foreground"
          >
            Project name
          </label>
          <Input
            id="workspace-name"
            value={name}
            maxLength={PROJECT_NAME_MAX}
            className="h-7 min-w-0 truncate bg-card px-1 py-0 font-semibold lg:h-6"
            onChange={(event) => onNameChange(event.target.value)}
          />
        </div>
        <p
          className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          {saved && <Check aria-hidden="true" className="hidden size-3.5 sm:block" />}
          <span className="max-sm:sr-only xl:hidden">{saved ? "Saved" : saveStatus}</span>
          <span className="hidden xl:inline">{saveStatus}</span>
        </p>
      </div>
      <div className="hidden lg:block">
        <SegmentedControl
          ariaLabel="Preview mode"
          value={view}
          onChange={onViewChange}
          className="w-auto"
          itemClassName="px-3.5"
          options={[
            { value: "page", label: "Page" },
            { value: "spread", label: "Spread" },
            {
              value: "physical",
              label: "Physical",
              disabled: !physicalPreviewSupported,
              title: physicalPreviewSupported ? undefined : physicalUnsupported,
            },
          ]}
        />
        {!physicalPreviewSupported && (
          <span className="sr-only">
            {physicalUnsupported}. Page and Spread previews are available.
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          aria-label="Print / PDF"
          aria-haspopup="dialog"
          className="w-9 sm:w-11 lg:w-auto"
          onClick={onPrint}
        >
          <Printer className="size-4.5 lg:size-4" aria-hidden="true" />
          <span className="hidden lg:inline">Print / PDF</span>
        </Button>
        <Button
          variant="outline"
          aria-label="Open projects"
          aria-haspopup="dialog"
          className="w-9 sm:w-11 lg:w-auto dark:bg-raised dark:hover:bg-muted"
          onClick={onProjects}
        >
          <FolderOpen className="size-4.5 lg:size-4" aria-hidden="true" />
          <span className="hidden lg:inline">Projects</span>
        </Button>
        <Button
          variant="outline"
          className="hidden max-w-52 lg:inline-flex xl:max-w-60 dark:bg-raised dark:hover:bg-muted"
          aria-haspopup="dialog"
          aria-label={`Notebook setup: ${notebookSummary}`}
          title={`Notebook setup: ${notebookSummary}`}
          onClick={onSetup}
        >
          <Settings2 aria-hidden="true" />
          <span className="truncate">{notebookSummary}</span>
        </Button>
        <Divider />
        <Button
          variant="ghost"
          size="icon"
          className="max-sm:w-8"
          aria-label="Undo"
          title="Undo (Ctrl/Cmd+Z)"
          disabled={!canUndo}
          onClick={onUndo}
        >
          <Undo2 aria-hidden="true" className="size-4.5 lg:size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="max-sm:w-8"
          aria-label="Redo"
          title="Redo (Ctrl/Cmd+Shift+Z)"
          disabled={!canRedo}
          onClick={onRedo}
        >
          <Redo2 aria-hidden="true" className="size-4.5 lg:size-4" />
        </Button>
      </div>
    </header>
  )
}
