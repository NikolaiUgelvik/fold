import { Plus, Trash2 } from "lucide-react"
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { Workspace } from "@/lib/editor-history"
import {
  copyNameFor,
  DEFAULT_WORKSPACE_NAME,
  deleteProject,
  freshWorkspace,
  listProjects,
  loadProject,
  PROJECT_NAME_MAX,
  projectIndex,
  type StoredProject,
  saveProject,
} from "@/lib/project-storage"
import { initialSettings, type Settings } from "@/lib/settings"
import { cn } from "@/lib/utils"

const savedAtFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" })
const formatSavedAt = (savedAt: number) => {
  const date = new Date(savedAt)
  return Number.isNaN(date.getTime()) ? "Unknown date" : savedAtFormat.format(date)
}

function useProjectCopies({
  settings,
  name,
  hasChanges,
  onOpen,
  onSaved,
}: Parameters<typeof ProjectsPanel>[0]) {
  const [copyName, setCopyName] = useState(copyNameFor(name))
  const [projects, setProjects] = useState<StoredProject[]>(() => {
    try {
      return listProjects()
    } catch {
      return []
    }
  })
  const [status, setStatus] = useState<{ text: string; error: boolean } | null>(null)
  const [pending, setPending] = useState<Workspace | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const needsProtection =
    hasChanges ||
    (!(settings === initialSettings && name === DEFAULT_WORKSPACE_NAME) &&
      !projects.some(
        (project) =>
          project.name === name && JSON.stringify(project.settings) === JSON.stringify(settings),
      ))

  function handleSaveCopy() {
    try {
      const trimmed = copyName.trim()
      if (projectIndex(listProjects(), trimmed) >= 0) {
        setStatus({
          text: "A saved copy already has this name. Choose a new name; existing copies will not be overwritten.",
          error: true,
        })
        return
      }
      const result = saveProject(trimmed, settings)
      if (!result.ok) {
        setStatus({ text: result.error, error: true })
        return
      }
      setProjects(listProjects())
      onSaved(result.value.name)
      setCopyName(copyNameFor(result.value.name))
      setStatus({ text: `Saved a copy named “${result.value.name}”.`, error: false })
    } catch {
      setStatus({ text: "Browser storage is unavailable. Your copy was not saved.", error: true })
    }
  }

  function requestOpen(workspace: Workspace) {
    if (needsProtection) setPending(workspace)
    else onOpen(workspace)
  }

  function handleLoad(project: StoredProject) {
    try {
      const result = loadProject(project.name)
      if (!result.ok) {
        setStatus({ text: result.error, error: true })
        return
      }
      requestOpen({ name: project.name, settings: result.value })
    } catch {
      setStatus({
        text: "Browser storage is unavailable. The saved copy could not be opened.",
        error: true,
      })
    }
  }

  function handleDelete(name: string) {
    try {
      if (!deleteProject(name)) throw new Error("Delete failed")
      setProjects(listProjects())
      setDeleting(null)
      setStatus({
        text: `Deleted saved copy “${name}”. The current draft is unchanged.`,
        error: false,
      })
    } catch {
      setStatus({ text: "The saved copy could not be deleted.", error: true })
    }
  }

  return {
    copyName,
    setCopyName,
    projects,
    status,
    pending,
    setPending,
    deleting,
    setDeleting,
    needsProtection,
    handleSaveCopy,
    requestOpen,
    handleLoad,
    handleDelete,
  }
}

export function ProjectsPanel(props: {
  settings: Settings
  name: string
  hasChanges: boolean
  onOpen: (workspace: Workspace) => void
  onSaved: (name: string) => void
}) {
  const inputId = useId()
  const hintId = useId()
  const {
    copyName,
    setCopyName,
    projects,
    status,
    pending,
    setPending,
    deleting,
    setDeleting,
    needsProtection,
    handleSaveCopy,
    requestOpen,
    handleLoad,
    handleDelete,
  } = useProjectCopies(props)

  return (
    <div data-slot="projects" className="projects-panel flex min-h-full flex-col">
      <section className="grid gap-4 p-5">
        <p id={hintId} className="text-xs leading-4 text-muted-foreground">
          Your current draft recovers automatically in this browser. Saved copies are snapshots you
          can return to. Nothing is uploaded or synced.
        </p>
        <div className="flex gap-2">
          <label htmlFor={inputId} className="sr-only">
            Save a copy as
          </label>
          <Input
            id={inputId}
            value={copyName}
            maxLength={PROJECT_NAME_MAX}
            aria-describedby={hintId}
            onChange={(event) => setCopyName(event.target.value)}
          />
          <Button type="button" onClick={handleSaveCopy}>
            Save a copy
          </Button>
        </div>
        {status && (
          <p
            role={status.error ? "alert" : "status"}
            className={cn("text-xs", status.error ? "text-destructive" : "text-muted-foreground")}
          >
            {status.text}
          </p>
        )}
        {pending && (
          <div
            className="grid gap-3 rounded-lg border border-foreground bg-accent p-3"
            role="alert"
          >
            <p className="text-xs">
              {needsProtection
                ? "This replaces the current draft. Save a copy above to keep your changes, or discard them to continue."
                : "Your copy is saved. You can now switch notebooks."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => setPending(null)}>
                Keep editing
              </Button>
              <Button type="button" onClick={() => props.onOpen(pending)}>
                {needsProtection ? "Discard draft and continue" : "Open notebook"}
              </Button>
            </div>
          </div>
        )}
        <div className="grid gap-2">
          <h3 className="text-xs font-semibold">Saved copies</h3>
          {projects.length === 0 ? (
            <p className="text-xs text-muted-foreground">No saved copies yet.</p>
          ) : (
            <ul className="grid gap-2">
              {projects.map((project) => {
                const confirming = deleting === project.name
                return (
                  <li
                    key={project.name}
                    className="flex min-h-13 flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-card px-3 py-2"
                  >
                    <span
                      aria-hidden="true"
                      className="h-7.75 w-5.5 shrink-0 rounded-xs border"
                      style={{ backgroundColor: project.settings.previewPaperColor }}
                    />
                    <div className="min-w-40 flex-1">
                      <p className="truncate text-xs font-semibold">{project.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        Saved {formatSavedAt(project.savedAt)}
                      </p>
                    </div>
                    {confirming ? (
                      <div className="ml-auto flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium">
                          <span aria-hidden="true">Permanently delete?</span>
                          <span className="sr-only">Permanently delete this saved copy?</span>
                        </span>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => handleDelete(project.name)}
                        >
                          Delete copy
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleting(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleLoad(project)}
                        >
                          Open
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete ${project.name}`}
                          title={`Delete ${project.name}`}
                          onClick={() => setDeleting(project.name)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>
      <div
        data-slot="projects-footer"
        className="sticky bottom-0 z-10 mt-auto flex min-h-14 items-center gap-2 border-t bg-background px-5 py-2"
      >
        <Button type="button" variant="outline" onClick={() => requestOpen(freshWorkspace())}>
          <Plus /> New notebook
        </Button>
      </div>
    </div>
  )
}
