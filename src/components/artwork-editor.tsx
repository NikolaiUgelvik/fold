import { artworkPlacements, replaceArtworkPlacements } from "@/components/artwork-editing"
import { ArtworkImport } from "@/components/artwork-import"
import { CheckboxField, FieldRow, NumberField } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import { type Artwork, type ArtworkPlacement, fitArtwork, pruneArtwork } from "@/lib/artwork"
import { createPageSurface } from "@/lib/page-surface"
import type { Settings, SettingsUpdate } from "@/lib/settings"

export type ArtworkSelection = { id: string; global: boolean } | null

export type ArtworkEditorProps = {
  settings: Settings
  currentPage: number
  editingDefaults: boolean
  artworkSelection: ArtworkSelection
  onArtworkSelectionChange: (selection: ArtworkSelection) => void
  artworkAspectRatioLocked: boolean
  onArtworkAspectRatioLockChange: (locked: boolean) => void
  onSettingsChange: SettingsUpdate
}

function ArtworkList({
  artwork,
  placements,
  global,
  artworkSelection,
  onArtworkSelectionChange,
}: Pick<ArtworkEditorProps, "artworkSelection" | "onArtworkSelectionChange"> & {
  artwork: Artwork
  placements: ArtworkPlacement[]
  global: boolean
}) {
  return (
    <div className="grid gap-1.5">
      <h4 className="text-xs font-semibold text-muted-foreground">
        {global ? "Shared on every page" : "Only on the current page"}
      </h4>
      {placements.length === 0 ? (
        <p className="text-xs text-muted-foreground">No {global ? "shared" : "page"} artwork.</p>
      ) : (
        <ul className="grid gap-1">
          {placements.map((placement, index) => {
            const asset = artwork.assets[placement.assetId]
            if (!asset) return null
            const selected =
              artworkSelection?.id === placement.id && artworkSelection.global === global
            return (
              <li key={placement.id}>
                <Button
                  type="button"
                  variant={selected ? "default" : "outline"}
                  aria-pressed={selected}
                  className="h-auto min-h-11 w-full justify-start gap-2 px-2 py-1.5"
                  onClick={() => onArtworkSelectionChange({ id: placement.id, global })}
                >
                  <img src={asset.src} alt="" className="size-8 shrink-0 object-contain" />
                  <span className="min-w-0 truncate text-left">{asset.name}</span>
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                    {index + 1}
                  </span>
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function ArtworkGeometry({
  placement,
  bounds,
  artworkAspectRatioLocked,
  onArtworkAspectRatioLockChange,
  onChange,
}: Pick<ArtworkEditorProps, "artworkAspectRatioLocked" | "onArtworkAspectRatioLockChange"> & {
  placement: ArtworkPlacement
  bounds: { width: number; height: number }
  onChange: (placement: ArtworkPlacement) => void
}) {
  const extent = Math.max(Math.hypot(bounds.width, bounds.height), 0.1)
  function update(key: "x" | "y" | "width" | "height" | "rotation", value: number) {
    const next = { ...placement, [key]: value }
    if (artworkAspectRatioLocked && key === "width") {
      next.height = (value * placement.height) / placement.width
    } else if (artworkAspectRatioLocked && key === "height") {
      next.width = (value * placement.width) / placement.height
    }
    onChange(fitArtwork(next, bounds))
  }
  return (
    <>
      <FieldRow>
        {(["x", "y"] as const).map((key) => (
          <NumberField
            key={key}
            label={`${key.toUpperCase()} (mm)`}
            value={Math.round(placement[key] * 1000) / 1000}
            min={-extent}
            max={extent}
            step={0.1}
            onChange={(value) => update(key, value)}
          />
        ))}
      </FieldRow>
      <FieldRow>
        {(["width", "height"] as const).map((key) => (
          <NumberField
            key={key}
            label={`${key === "width" ? "Width" : "Height"} (mm)`}
            value={Math.round(placement[key] * 1000) / 1000}
            min={0.1}
            max={extent}
            step={0.1}
            onChange={(value) => update(key, value)}
          />
        ))}
      </FieldRow>
      <CheckboxField
        title="Lock aspect ratio"
        description="Keep the current proportions when resizing by numbers or dragging."
        checked={artworkAspectRatioLocked}
        onChange={onArtworkAspectRatioLockChange}
      />
      <NumberField
        label="Rotation (degrees clockwise)"
        value={Math.round(placement.rotation * 1000) / 1000}
        min={-360}
        max={360}
        step={0.1}
        onChange={(value) => update("rotation", value)}
      />
      <p className="text-xs leading-4 text-muted-foreground">
        X and Y measure the unrotated image’s top-left from the content margins. Rotated artwork
        stays entirely inside the margins; oversized artwork is reduced to fit.
      </p>
    </>
  )
}

function resolveArtworkSelection(props: ArtworkEditorProps) {
  const { settings, currentPage, editingDefaults, artworkSelection: selection } = props
  if (!selection) return null
  if (editingDefaults && !selection.global) return null
  const placements = artworkPlacements(settings.artwork, currentPage, selection.global)
  const selectedIndex = placements.findIndex((placement) => placement.id === selection.id)
  const storedPlacement = placements[selectedIndex]
  if (!storedPlacement) return null
  const asset = settings.artwork.assets[storedPlacement.assetId]
  if (!asset) return null
  return { selection, placements, selectedIndex, storedPlacement, asset }
}

function SelectedArtworkEditor(
  props: ArtworkEditorProps & { bounds: { width: number; height: number }; hasRoom: boolean },
) {
  const { settings, currentPage, onArtworkSelectionChange, onSettingsChange, bounds, hasRoom } =
    props
  const selected = resolveArtworkSelection(props)
  if (!selected) return null
  const { selection, placements, selectedIndex, storedPlacement, asset } = selected
  const artwork = settings.artwork
  const placement = hasRoom ? fitArtwork(storedPlacement, bounds) : storedPlacement

  function replaceSelected(next: ArtworkPlacement) {
    onSettingsChange(
      "artwork",
      replaceArtworkPlacements(
        artwork,
        currentPage,
        selection.global,
        placements.map((item) => (item.id === selection.id ? next : item)),
      ),
    )
  }

  function removeSelected() {
    onSettingsChange(
      "artwork",
      pruneArtwork(
        replaceArtworkPlacements(
          artwork,
          currentPage,
          selection.global,
          placements.filter((item) => item.id !== selection.id),
        ),
      ),
    )
    onArtworkSelectionChange(null)
  }

  function duplicateSelected() {
    const copy = fitArtwork(
      { ...placement, id: crypto.randomUUID(), x: placement.x + 3, y: placement.y + 3 },
      bounds,
    )
    const next = [...placements]
    next.splice(selectedIndex + 1, 0, copy)
    onSettingsChange(
      "artwork",
      replaceArtworkPlacements(artwork, currentPage, selection.global, next),
    )
    onArtworkSelectionChange({ id: copy.id, global: selection.global })
  }

  function reorderSelected(direction: -1 | 1) {
    const targetIndex = selectedIndex + direction
    if (targetIndex < 0 || targetIndex >= placements.length) return
    const next = [...placements]
    next.splice(selectedIndex, 1)
    next.splice(targetIndex, 0, storedPlacement)
    onSettingsChange(
      "artwork",
      replaceArtworkPlacements(artwork, currentPage, selection.global, next),
    )
  }

  function promoteSelected() {
    if (selection.global) return
    const next = replaceArtworkPlacements(
      artwork,
      currentPage,
      false,
      placements.filter((item) => item.id !== selection.id),
    )
    onSettingsChange("artwork", { ...next, global: [...next.global, placement] })
    onArtworkSelectionChange({ id: placement.id, global: true })
  }

  return (
    <div className="grid gap-3 border-t pt-3" key={`${selection.global}:${selection.id}`}>
      <h4 className="break-words text-sm font-semibold">{asset.name}</h4>
      {selection.global && (
        <p className="rounded-md border bg-muted p-2 text-xs">
          Editing shared artwork: changes affect every page.
        </p>
      )}
      {hasRoom && (
        <ArtworkGeometry
          {...props}
          placement={placement}
          bounds={bounds}
          onChange={replaceSelected}
        />
      )}
      <FieldRow>
        <Button
          type="button"
          variant="outline"
          disabled={selectedIndex === 0}
          onClick={() => reorderSelected(-1)}
        >
          Send backward
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={selectedIndex === placements.length - 1}
          onClick={() => reorderSelected(1)}
        >
          Bring forward
        </Button>
      </FieldRow>
      <FieldRow>
        <Button type="button" variant="outline" disabled={!hasRoom} onClick={duplicateSelected}>
          Duplicate
        </Button>
        <Button type="button" variant="outline" onClick={removeSelected}>
          Delete artwork
        </Button>
      </FieldRow>
      {!selection.global && (
        <Button
          type="button"
          variant="outline"
          className="h-auto whitespace-normal py-2"
          onClick={promoteSelected}
        >
          Move to shared artwork on every page
        </Button>
      )}
    </div>
  )
}

export function ArtworkEditor(props: ArtworkEditorProps) {
  const { settings, currentPage, editingDefaults } = props
  const artwork = settings.artwork
  const bounds = createPageSurface(settings, currentPage, [], false).artworkBounds
  const hasRoom = bounds.width > 0 && bounds.height > 0

  return (
    <section className="grid gap-3 border-b p-4.5" aria-label="Artwork">
      <h3 className="text-sm font-semibold text-foreground">Artwork</h3>
      <p className="text-xs leading-4 text-muted-foreground">
        {editingDefaults
          ? "Notebook defaults edit shared artwork on every page. Each page positions it relative to its own margins."
          : `Artwork edits target current logical page ${currentPage}, not the multi-page selection. Shared artwork below changes on every page.`}
      </p>
      <ArtworkImport {...props} hasRoom={hasRoom} />
      {!hasRoom && (
        <p role="status" className="text-xs text-muted-foreground">
          Reduce the margins to make room for artwork.
        </p>
      )}
      <ArtworkList {...props} artwork={artwork} placements={artwork.global} global />
      {!editingDefaults && (
        <ArtworkList
          {...props}
          artwork={artwork}
          placements={artwork.pages[currentPage] ?? []}
          global={false}
        />
      )}
      <p className="text-xs leading-4 text-muted-foreground">
        Later items appear in front. Page artwork is always in front of shared artwork. Select an
        image here or on the flat preview; drag it to move and use its corner to resize.
      </p>
      <SelectedArtworkEditor {...props} bounds={bounds} hasRoom={hasRoom} />
    </section>
  )
}
