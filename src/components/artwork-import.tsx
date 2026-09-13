import { useId, useLayoutEffect, useRef, useState } from "react"

import { artworkPlacements, replaceArtworkPlacements } from "@/components/artwork-editing"
import type { ArtworkEditorProps } from "@/components/artwork-editor"
import { Field } from "@/components/form-controls"
import { Input } from "@/components/ui/input"
import {
  type Artwork,
  type ArtworkAsset,
  type ArtworkBounds,
  type ArtworkPlacement,
  fitArtwork,
} from "@/lib/artwork"
import { importArtwork } from "@/lib/artwork-assets"
import { createPageSurface } from "@/lib/page-surface"

function importError(file: File, reason: unknown) {
  const message = reason instanceof Error ? reason.message : "Could not load this image."
  return `${file.name}: ${message}`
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

export function ArtworkImport(
  props: Pick<
    ArtworkEditorProps,
    "settings" | "currentPage" | "editingDefaults" | "onSettingsChange" | "onArtworkSelectionChange"
  > & { hasRoom: boolean },
) {
  const { currentPage, editingDefaults, hasRoom } = props
  const fileId = useId()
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
    const results = await Promise.allSettled(files.map(importArtwork))
    if (scope !== uploadScope.current) return
    const current = latest.current
    const currentBounds = createPageSurface(
      current.settings,
      current.currentPage,
      [],
      false,
    ).artworkBounds
    if (currentBounds.width <= 0 || currentBounds.height <= 0) {
      setError("The current margins leave no room for artwork. Reduce them and import again.")
      setUploading(false)
      return
    }
    const { assets, added, errors } = collectImportedArtwork(
      current.settings.artwork,
      files,
      results,
      currentBounds,
    )
    if (added.length) {
      const existing = artworkPlacements(
        current.settings.artwork,
        current.currentPage,
        current.editingDefaults,
      )
      current.onSettingsChange(
        "artwork",
        replaceArtworkPlacements(
          { ...current.settings.artwork, assets },
          current.currentPage,
          current.editingDefaults,
          [...existing, ...added],
        ),
      )
      current.onArtworkSelectionChange({
        id: added[added.length - 1].id,
        global: current.editingDefaults,
      })
    }
    setError(errors.join(" "))
    setUploading(false)
  }

  return (
    <>
      <Field
        label={editingDefaults ? "Import shared artwork" : `Import artwork for page ${currentPage}`}
        htmlFor={fileId}
        hint="SVG, PNG, JPEG or WebP. Select multiple files to add multiple images."
      >
        <Input
          id={fileId}
          type="file"
          accept=".svg,.png,.jpg,.jpeg,.webp,image/svg+xml,image/png,image/jpeg,image/webp"
          multiple
          disabled={uploading || !hasRoom}
          className="h-auto min-h-11 text-xs"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? [])
            event.target.value = ""
            void upload(files)
          }}
        />
      </Field>
      {uploading && (
        <p role="status" className="text-xs">
          Importing artwork…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  )
}
