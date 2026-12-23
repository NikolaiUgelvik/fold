import { ImagePlus, Plus } from "lucide-react"
import { useId, useLayoutEffect, useRef, useState } from "react"

import { artworkBoundsFor, updatePlacements } from "@/components/artwork-editing"
import type { ArtworkEditorProps } from "@/components/artwork-editor"
import { FieldFeedback } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import {
  type Artwork,
  type ArtworkAsset,
  type ArtworkBounds,
  type ArtworkPlacement,
  fitArtwork,
} from "@/lib/artwork"
import { importArtwork } from "@/lib/artwork-assets"
import { cn } from "@/lib/utils"

function importError(file: File, reason: unknown) {
  const message = reason instanceof Error ? reason.message : "Could not load this image."
  return `Could not import ${file.name}. ${message}. Try another image.`
}

function collectImportedArtwork(
  artwork: Artwork,
  files: File[],
  results: PromiseSettledResult<ArtworkAsset>[],
  bounds: ArtworkBounds,
) {
  const assets = { ...artwork.assets }
  const added: ArtworkPlacement[] = []
  const errors: string[] = []
  const width = Math.min(50, bounds.width)
  for (const [index, result] of results.entries()) {
    if (result.status === "rejected") {
      errors.push(importError(files[index], result.reason))
      continue
    }
    const imported =
      Object.values(assets).find((asset) => asset.src === result.value.src) ?? result.value
    assets[imported.id] = imported
    added.push(
      fitArtwork(
        {
          id: crypto.randomUUID(),
          assetId: imported.id,
          x: 0,
          y: 0,
          width,
          height: (width * imported.height) / imported.width,
          rotation: 0,
        },
        bounds,
      ),
    )
  }
  return { assets, added, errors }
}

const ACCEPTED_TYPES = ".svg,.png,.jpg,.jpeg,.webp,image/svg+xml,image/png,image/jpeg,image/webp"
const IMPORT_HINT = "SVG, PNG, JPEG or WebP. Select multiple files to add multiple images."

/** Import state for the artwork sections. Render exactly one of ArtworkDropZone or ArtworkImportButton. */
export function useArtworkImport(
  props: Pick<
    ArtworkEditorProps,
    "settings" | "currentPage" | "editingDefaults" | "onSettingsChange" | "onArtworkSelectionChange"
  > & { hasRoom: boolean },
) {
  const { currentPage, editingDefaults, hasRoom } = props
  const fileId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const latest = useRef(props)
  const uploadScope = useRef<{ page: number; global: boolean } | null>(null)
  useLayoutEffect(() => {
    latest.current = props
  })
  useLayoutEffect(() => {
    uploadScope.current = { page: currentPage, global: editingDefaults }
    return () => {
      uploadScope.current = null
    }
  }, [currentPage, editingDefaults])

  async function upload(files: File[]) {
    if (!files.length) return
    const scope = uploadScope.current
    setUploading(true)
    setError("")
    try {
      const results = await Promise.allSettled(files.map(importArtwork))
      if (scope !== uploadScope.current) return
      const current = latest.current
      const currentBounds = artworkBoundsFor(current.settings, current.currentPage)
      if (currentBounds.width <= 0 || currentBounds.height <= 0) {
        setError("The current margins leave no room for artwork. Reduce them and import again.")
        return
      }
      const { assets, added, errors } = collectImportedArtwork(
        current.settings.artwork,
        files,
        results,
        currentBounds,
      )
      if (added.length) {
        current.onSettingsChange(
          "artwork",
          updatePlacements(
            { ...current.settings.artwork, assets },
            current.currentPage,
            current.editingDefaults,
            (existing) => [...existing, ...added],
          ),
        )
        current.onArtworkSelectionChange({
          id: added[added.length - 1].id,
          global: current.editingDefaults,
        })
      }
      setError(errors.join(" "))
    } finally {
      setUploading(false)
    }
  }

  return {
    fileId,
    inputRef,
    label: "Import artwork",
    describedBy: error ? `${fileId}-hint ${fileId}-error` : `${fileId}-hint`,
    hintId: `${fileId}-hint`,
    disabled: uploading || !hasRoom,
    uploading,
    error,
    upload,
  }
}

function ArtworkFileInput({
  importer,
  className,
  hidden = false,
}: {
  importer: ReturnType<typeof useArtworkImport>
  className?: string
  hidden?: boolean
}) {
  return (
    <input
      ref={importer.inputRef}
      id={importer.fileId}
      type="file"
      accept={ACCEPTED_TYPES}
      multiple
      disabled={importer.disabled}
      aria-label={importer.label}
      aria-describedby={importer.describedBy}
      aria-invalid={Boolean(importer.error)}
      tabIndex={hidden ? -1 : undefined}
      aria-hidden={hidden || undefined}
      className={className}
      onChange={(event) => {
        const files = Array.from(event.target.files ?? [])
        event.target.value = ""
        void importer.upload(files)
      }}
    />
  )
}

/** Dashed drop zone for an empty artwork list. The file input covers it, so click, keyboard and drop all work. */
export function ArtworkDropZone({ importer }: { importer: ReturnType<typeof useArtworkImport> }) {
  return (
    <div
      data-slot="artwork-drop-zone"
      data-disabled={importer.disabled || undefined}
      className="artwork-drop-zone relative flex min-h-14 items-center justify-center gap-2 rounded-md border border-dashed border-input has-aria-invalid:border-destructive bg-card px-3 py-2 text-foreground focus-within:border-foreground focus-within:ring-2 focus-within:ring-ring hover:bg-muted data-[disabled]:opacity-50"
    >
      <ImagePlus aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <span aria-hidden="true" className="grid text-xs leading-4">
        <span className="font-medium">Import artwork</span>
        <span className="text-muted-foreground">SVG, PNG, JPEG or WebP</span>
      </span>
      <ArtworkFileInput
        importer={importer}
        className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      />
      <span id={importer.hintId} className="sr-only">
        {IMPORT_HINT}
      </span>
    </div>
  )
}

/** Compact Import button for a section header. It opens the hidden file input. */
export function ArtworkImportButton({
  importer,
}: {
  importer: ReturnType<typeof useArtworkImport>
}) {
  return (
    <>
      <Button
        type="button"
        variant="sunk"
        size="xs"
        disabled={importer.disabled}
        aria-label={importer.label}
        aria-describedby={importer.describedBy}
        aria-invalid={Boolean(importer.error)}
        title={importer.label}
        onClick={() => importer.inputRef.current?.click()}
      >
        <Plus aria-hidden="true" />
        Import
      </Button>
      <ArtworkFileInput importer={importer} hidden className="sr-only" />
      <span id={importer.hintId} className="sr-only">
        {IMPORT_HINT}
      </span>
    </>
  )
}

/** Upload progress and errors, shown in the section body. */
export function ArtworkImportStatus({
  importer,
  className,
}: {
  importer: ReturnType<typeof useArtworkImport>
  className?: string
}) {
  return (
    <>
      <div aria-live="polite" className={cn("text-xs text-muted-foreground", className)}>
        {importer.uploading && "Importing artwork…"}
      </div>
      <FieldFeedback id={`${importer.fileId}-error`} error={importer.error} />
    </>
  )
}
