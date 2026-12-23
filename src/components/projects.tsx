import { CircleAlert, Plus, Trash2 } from "lucide-react"
import { useEffect, useId, useRef, useState } from "react"
import { ConfirmAction } from "@/components/confirm-action"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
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

const savedAtFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" })
const formatSavedAt = (savedAt: number) => {
  const date = new Date(savedAt)
  return Number.isNaN(date.getTime()) ? "Unknown date" : savedAtFormat.format(date)
}

type PendingAction =
  | { kind: "delete"; name: string; error?: string }
  | { kind: "open"; workspace: Workspace }
type Status = { text: string; error: boolean }

function readCopies() {
  try {
    return listProjects()
  } catch {
    return null
  }
}

// Recovery can change property order without changing the notebook.
function sameSettings(current: Settings, saved: Settings) {
  return (Object.keys(current) as (keyof Settings)[]).every(
    (key) =>
      current[key] === saved[key] || JSON.stringify(current[key]) === JSON.stringify(saved[key]),
  )
}

function nameError(name: string, projects: StoredProject[], submit: boolean) {
  if (!name) return submit ? "Enter a copy name." : ""
  return projectIndex(projects, name) >= 0 ? "Copy name in use. Enter a different name." : ""
}

function SaveCopyForm({
  name,
  settings,
  projects,
  onProjects,
  onSaved,
  onStatus,
}: {
  name: string
  settings: Settings
  projects: StoredProject[]
  onProjects: (projects: StoredProject[]) => void
  onSaved: (name: string) => void
  onStatus: (status: Status | null) => void
}) {
  const id = useId()
  const summary = useRef<HTMLDivElement>(null)
  const [copyName, setCopyName] = useState(copyNameFor(name))
  const [checked, setChecked] = useState<{ submitted: boolean } | null>(null)
  const error = checked ? nameError(copyName.trim(), projects, checked.submitted) : ""
  useEffect(() => {
    if (checked?.submitted && error) summary.current?.focus()
  }, [checked, error])

  function save() {
    onStatus(null)
    const trimmed = copyName.trim()
    try {
      // Check again in case a different tab saved a copy while this dialog was open.
      const latest = listProjects()
      if (nameError(trimmed, latest, true)) {
        onProjects(latest)
        setChecked({ submitted: true })
        return
      }
      setChecked(null)
      const result = saveProject(trimmed, settings)
      if (!result.ok) {
        onStatus({ text: result.error, error: true })
        return
      }
      onSaved(result.value.name)
      setCopyName(copyNameFor(result.value.name))
      onStatus({ text: `Saved “${result.value.name}” in this browser.`, error: false })
    } catch {
      onStatus({
        text: "Fold could not save this copy. Allow browser storage and try again.",
        error: true,
      })
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
      className="grid min-w-0 gap-2"
    >
      <Field data-invalid={Boolean(error) || undefined} className="gap-1">
        <FieldLabel htmlFor={id}>Copy name</FieldLabel>
        <FieldDescription id={`${id}-hint`} className="text-xs">
          All fields are required. Use up to {PROJECT_NAME_MAX} characters.
        </FieldDescription>
        <Input
          id={id}
          required
          value={copyName}
          maxLength={PROJECT_NAME_MAX}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
          onChange={(event) => {
            setCopyName(event.target.value)
            setChecked(null)
            onStatus(null)
          }}
          onBlur={() => {
            if (!checked) setChecked({ submitted: false })
          }}
        />
        <div aria-live="polite" className="min-h-8 sm:min-h-4">
          {error && (
            <FieldError id={`${id}-error`} className="flex items-start gap-1 text-xs leading-4">
              <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
              {error}
            </FieldError>
          )}
        </div>
      </Field>
      {error && checked?.submitted && (
        <Alert
          ref={summary}
          className="focus:outline-2 focus:outline-ring"
          tabIndex={-1}
          variant="destructive"
          role="group"
          aria-labelledby={`${id}-summary`}
        >
          <div>
            <h3 id={`${id}-summary`} className="font-semibold">
              Check the copy name
            </h3>
            <ul>
              <li>
                <a
                  className="inline-block min-h-6 underline"
                  href={`#${id}`}
                  onClick={(event) => {
                    event.preventDefault()
                    document.getElementById(id)?.focus()
                  }}
                >
                  {error}
                </a>
              </li>
            </ul>
          </div>
        </Alert>
      )}
      <Button type="submit" className="justify-self-start">
        Save a copy
      </Button>
    </form>
  )
}

export function ProjectsPanel({
  settings,
  name,
  hasChanges,
  onOpen,
  onSaved,
}: {
  settings: Settings
  name: string
  hasChanges: boolean
  onOpen: (workspace: Workspace) => void
  onSaved: (name: string) => void
}) {
  const [projects, setProjects] = useState(readCopies)
  const [status, setStatus] = useState<Status | null>(null)
  const [pending, setPending] = useState<PendingAction | null>(null)
  const listTitle = useRef<HTMLHeadingElement>(null)

  function requestOpen(workspace: Workspace) {
    setStatus(null)
    const fresh =
      name === DEFAULT_WORKSPACE_NAME &&
      (settings === initialSettings || (hasChanges && sameSettings(settings, initialSettings)))
    const saved = projects?.some(
      (project) =>
        project.name === name && project.settings && sameSettings(settings, project.settings),
    )
    if (!fresh && !saved) setPending({ kind: "open", workspace })
    else onOpen(workspace)
  }

  function handleLoad(project: StoredProject) {
    try {
      const result = loadProject(project.name)
      if (!result.ok) {
        setStatus({ text: `${result.error} Choose another copy.`, error: true })
        return
      }
      requestOpen({ name: project.name, settings: result.value })
    } catch {
      setStatus({
        text: "Fold could not open this copy. Allow browser storage and try again.",
        error: true,
      })
    }
  }

  function handleDelete(copy: string) {
    try {
      if (!deleteProject(copy)) throw new Error("Delete failed")
      setProjects(readCopies())
      setPending(null)
      setStatus({ text: `Deleted “${copy}”. The current draft is unchanged.`, error: false })
    } catch {
      setPending({
        kind: "delete",
        name: copy,
        error: "Fold could not delete this copy. Check browser storage and try again.",
      })
    }
  }

  return (
    <div data-slot="projects" className="projects-panel flex flex-col">
      <section className="grid grid-cols-1 gap-4 p-4 sm:p-5">
        <p className="text-xs leading-4 text-muted-foreground">
          Fold keeps the draft and saved copies in this browser. You can open a saved copy at any
          time.
        </p>
        <SaveCopyForm
          name={name}
          settings={settings}
          projects={projects ?? []}
          onProjects={setProjects}
          onSaved={(savedName) => {
            setProjects(readCopies())
            onSaved(savedName)
          }}
          onStatus={setStatus}
        />
        <div className="grid gap-2">
          <h3 ref={listTitle} tabIndex={-1} className="text-xs font-semibold">
            Saved copies
          </h3>
          <div aria-live="polite" className="wrap-anywhere text-xs">
            {status?.error ? (
              <Alert variant="destructive">
                <CircleAlert aria-hidden="true" />
                {status.text}
              </Alert>
            ) : (
              status?.text
            )}
          </div>
          {!projects ? (
            <Alert variant="destructive">
              <CircleAlert aria-hidden="true" />
              Fold cannot read saved copies. Allow browser storage and reopen Projects.
            </Alert>
          ) : projects.length === 0 ? (
            <p className="text-xs text-muted-foreground">No saved copies yet.</p>
          ) : (
            <ul className="grid grid-cols-1 gap-2">
              {projects.map((project) => (
                <li
                  key={project.name}
                  className="flex min-h-13 flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-card px-3 py-2"
                >
                  <span
                    aria-hidden="true"
                    className="h-8 w-5 shrink-0 rounded-xs border"
                    style={{ backgroundColor: project.settings?.previewPaperColor }}
                  />
                  <div className="min-w-40 flex-1">
                    <p className="wrap-anywhere text-xs font-semibold">{project.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Saved {formatSavedAt(project.savedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Open ${project.name}`}
                      onClick={() => handleLoad(project)}
                    >
                      Open
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${project.name}`}
                      title={`Delete ${project.name}`}
                      onClick={() => {
                        setStatus(null)
                        setPending({ kind: "delete", name: project.name })
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
      <div
        data-slot="projects-footer"
        className="lg:sticky bottom-0 z-10 flex min-h-14 items-center gap-2 border-t bg-background px-4 py-2 sm:px-5"
      >
        <Button variant="outline" onClick={() => requestOpen(freshWorkspace())}>
          <Plus aria-hidden="true" /> Create notebook
        </Button>
      </div>
      {pending?.kind === "delete" && (
        <ConfirmAction
          title="Delete saved copy?"
          description={`This permanently deletes “${pending.name}”. Your current draft stays in this browser.`}
          confirmLabel="Delete copy"
          keepLabel="Keep copy"
          error={pending.error}
          fallbackFocus={listTitle}
          onConfirm={() => handleDelete(pending.name)}
          onClose={() => setPending(null)}
        />
      )}
      {pending?.kind === "open" && (
        <ConfirmAction
          title="Discard current draft?"
          description={`Opening “${pending.workspace.name}” replaces your current draft. To save a copy first, select Keep editing.`}
          confirmLabel="Discard draft"
          keepLabel="Keep editing"
          onConfirm={() => onOpen(pending.workspace)}
          onClose={() => setPending(null)}
        />
      )}
    </div>
  )
}
