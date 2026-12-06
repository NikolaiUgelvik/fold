import { ArrowDownToLine, ArrowUpToLine, Copy, Layers, Lock, LockOpen, Trash2 } from "lucide-react"
import { type ReactNode, useId } from "react"

import { artworkBoundsFor, artworkPlacements, updatePlacements } from "@/components/artwork-editing"
import {
  ArtworkDropZone,
  ArtworkImportButton,
  ArtworkImportStatus,
  useArtworkImport,
} from "@/components/artwork-import"
import { Field, HelpTip, NumberInput } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import { type Artwork, type ArtworkPlacement, fitArtwork, pruneArtwork } from "@/lib/artwork"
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

const round3 = (value: number) => Math.round(value * 1000) / 1000

const LAYER_HELP =
  "Later items appear in front. Page artwork is always in front of shared artwork. Select an image here or on the flat preview; drag it to move and use its corner to resize."
const GEOMETRY_HELP =
  "X and Y measure the unrotated image’s top-left from the content margins. Rotated artwork stays entirely inside the margins; oversized artwork is reduced to fit."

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
    <ul
      className="grid gap-1"
      aria-label={global ? "Shared on every page" : "Only on the current page"}
    >
      {placements.map((placement, index) => {
        const asset = artwork.assets[placement.assetId]
        if (!asset) return null
        const selected = artworkSelection?.id === placement.id && artworkSelection.global === global
        return (
          <li key={placement.id}>
            <Button
              type="button"
              variant="outline"
              aria-pressed={selected}
              className="h-auto min-h-11 w-full justify-start gap-2 px-2 py-1 font-normal lg:h-auto lg:min-h-9 lg:px-2"
              onClick={() => onArtworkSelectionChange({ id: placement.id, global })}
            >
              <img
                src={asset.src}
                alt=""
                className="size-5 shrink-0 rounded-sm bg-card object-contain"
              />
              <span className="min-w-0 truncate text-left">{asset.name}</span>
              <span className="ml-auto shrink-0 text-xs font-normal text-muted-foreground">
                {index + 1}
              </span>
            </Button>
          </li>
        )
      })}
    </ul>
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
  const id = useId()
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
  const LockIcon = artworkAspectRatioLocked ? Lock : LockOpen
  return (
    <>
      <Field label="Position" htmlFor={`${id}-x`}>
        <div className="flex min-w-0 gap-1.5">
          {(["x", "y"] as const).map((key) => (
            <NumberInput
              key={key}
              id={`${id}-${key}`}
              label={`${key.toUpperCase()} (mm)`}
              ariaLabel={`${key.toUpperCase()} (mm)`}
              unit={key.toUpperCase()}
              value={round3(placement[key])}
              min={-extent}
              max={extent}
              step={0.1}
              onChange={(value) => update(key, value)}
              className="flex-1"
            />
          ))}
        </div>
      </Field>
      <Field
        label="Size"
        htmlFor={`${id}-width`}
        labelAside={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="ml-auto"
            aria-label="Lock aspect ratio"
            aria-pressed={artworkAspectRatioLocked}
            title="Lock aspect ratio: keep the current proportions when resizing by numbers or dragging."
            onClick={() => onArtworkAspectRatioLockChange(!artworkAspectRatioLocked)}
          >
            <LockIcon aria-hidden="true" />
          </Button>
        }
      >
        <div className="flex min-w-0 gap-1.5">
          {(["width", "height"] as const).map((key) => (
            <NumberInput
              key={key}
              id={`${id}-${key}`}
              label={`${key === "width" ? "Width" : "Height"} (mm)`}
              ariaLabel={`${key === "width" ? "Width" : "Height"} (mm)`}
              unit={key === "width" ? "W" : "H"}
              value={round3(placement[key])}
              min={0.1}
              max={extent}
              step={0.1}
              onChange={(value) => update(key, value)}
              className="flex-1"
            />
          ))}
        </div>
      </Field>
      <Field label="Rotation" htmlFor={`${id}-rotation`}>
        <NumberInput
          id={`${id}-rotation`}
          label="Rotation (degrees clockwise)"
          ariaLabel="Rotation (degrees clockwise)"
          unit="°"
          value={round3(placement.rotation)}
          min={-360}
          max={360}
          step={0.1}
          onChange={(value) => update("rotation", value)}
        />
      </Field>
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
  const {
    settings,
    currentPage,
    editingDefaults,
    onArtworkSelectionChange,
    onSettingsChange,
    bounds,
    hasRoom,
  } = props
  const selected = resolveArtworkSelection(props)
  if (!selected) return null
  const { selection, placements, selectedIndex, storedPlacement, asset } = selected
  const artwork = settings.artwork
  const placement = hasRoom ? fitArtwork(storedPlacement, bounds) : storedPlacement

  function replaceSelected(next: ArtworkPlacement) {
    onSettingsChange(
      "artwork",
      updatePlacements(artwork, currentPage, selection.global, (items) =>
        items.map((item) => (item.id === selection.id ? next : item)),
      ),
    )
  }

  function removeSelected() {
    onSettingsChange(
      "artwork",
      pruneArtwork(
        updatePlacements(artwork, currentPage, selection.global, (items) =>
          items.filter((item) => item.id !== selection.id),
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
    onSettingsChange(
      "artwork",
      updatePlacements(artwork, currentPage, selection.global, (items) => [
        ...items.slice(0, selectedIndex + 1),
        copy,
        ...items.slice(selectedIndex + 1),
      ]),
    )
    onArtworkSelectionChange({ id: copy.id, global: selection.global })
  }

  function reorderSelected(direction: -1 | 1) {
    const targetIndex = selectedIndex + direction
    if (targetIndex < 0 || targetIndex >= placements.length) return
    onSettingsChange(
      "artwork",
      updatePlacements(artwork, currentPage, selection.global, (items) => {
        const next = items.filter((_, index) => index !== selectedIndex)
        next.splice(targetIndex, 0, storedPlacement)
        return next
      }),
    )
  }

  function promoteSelected() {
    if (selection.global) return
    const next = updatePlacements(artwork, currentPage, false, (items) =>
      items.filter((item) => item.id !== selection.id),
    )
    onSettingsChange("artwork", { ...next, global: [...next.global, placement] })
    onArtworkSelectionChange({ id: placement.id, global: true })
  }

  const actions = [
    {
      label: "Send backward",
      icon: ArrowDownToLine,
      disabled: selectedIndex === 0,
      onClick: () => reorderSelected(-1),
    },
    {
      label: "Bring forward",
      icon: ArrowUpToLine,
      disabled: selectedIndex === placements.length - 1,
      onClick: () => reorderSelected(1),
    },
    { label: "Duplicate", icon: Copy, disabled: !hasRoom, onClick: duplicateSelected },
  ]

  return (
    <div
      className="grid gap-2"
      key={`${selection.global}:${selection.id}`}
      data-slot="selected-artwork"
    >
      <h4 className="sr-only">{asset.name}</h4>
      {selection.global && !editingDefaults && (
        <p className="text-xs leading-4 text-muted-foreground">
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
      <div className="flex items-center gap-1.5">
        {actions.map(({ label, icon: Icon, disabled, onClick }) => (
          <Button
            key={label}
            type="button"
            variant="outline"
            size="icon"
            aria-label={label}
            title={label}
            disabled={disabled}
            onClick={onClick}
          >
            <Icon aria-hidden="true" />
          </Button>
        ))}
        <Button
          type="button"
          variant="danger"
          size="icon"
          className="ml-auto"
          aria-label="Delete artwork"
          title="Delete artwork"
          onClick={removeSelected}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      {!selection.global && (
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-11 w-full whitespace-normal py-1.5 lg:h-auto lg:min-h-8"
          title="Move to shared artwork on every page"
          onClick={promoteSelected}
        >
          <Layers aria-hidden="true" />
          Move to every page
        </Button>
      )}
      {hasRoom && (
        <p className="flex items-start gap-1.5 text-xs leading-4 text-muted-foreground">
          <span className="min-w-0 flex-1">
            Position and size are in mm from the content margins.
          </span>
          <HelpTip text={GEOMETRY_HELP} />
        </p>
      )}
    </div>
  )
}

function ArtworkSectionHeader({
  title,
  help,
  children,
}: {
  title: string
  help: string
  children?: ReactNode
}) {
  return (
    <div className="inspector-section-header">
      <h3 className="inspector-section-title">{title}</h3>
      <HelpTip text={help} />
      <span className="flex-1" />
      {children}
    </div>
  )
}

export function ArtworkEditor(props: ArtworkEditorProps) {
  const { settings, currentPage, editingDefaults, artworkSelection } = props
  const artwork = settings.artwork
  const bounds = artworkBoundsFor(settings, currentPage)
  const hasRoom = bounds.width > 0 && bounds.height > 0
  const importer = useArtworkImport({ ...props, hasRoom })
  const pagePlacements = artwork.pages[currentPage] ?? []
  const importTargetPlacements = editingDefaults ? artwork.global : pagePlacements
  const importControls = importTargetPlacements.length > 0 && (
    <ArtworkImportButton importer={importer} />
  )
  const importBody = (
    <>
      {importTargetPlacements.length === 0 && <ArtworkDropZone importer={importer} />}
      {!hasRoom && (
        <p role="status" className="text-xs text-muted-foreground">
          Reduce the margins to make room for artwork.
        </p>
      )}
      <ArtworkImportStatus importer={importer} />
    </>
  )
  const selectedEditor = (global: boolean) =>
    artworkSelection?.global === global && (
      <SelectedArtworkEditor {...props} bounds={bounds} hasRoom={hasRoom} />
    )

  const globalSection = (
    <section className="inspector-section" aria-label={editingDefaults ? "Artwork" : undefined}>
      <ArtworkSectionHeader
        title="Artwork on every page"
        help={
          editingDefaults
            ? `Notebook defaults edit shared artwork on every page. Each page positions it relative to its own margins. ${LAYER_HELP}`
            : `Shared artwork changes on every page. ${LAYER_HELP}`
        }
      >
        {editingDefaults && importControls}
      </ArtworkSectionHeader>
      {editingDefaults && importBody}
      {artwork.global.length > 0 ? (
        <ArtworkList {...props} artwork={artwork} placements={artwork.global} global />
      ) : (
        !editingDefaults && (
          <p className="text-xs leading-4 text-muted-foreground">
            None. Move an image here to repeat it on all pages.
          </p>
        )
      )}
      {selectedEditor(true)}
    </section>
  )

  if (editingDefaults) return globalSection

  return (
    <section className="contents" aria-label="Artwork">
      <section className="inspector-section">
        <ArtworkSectionHeader
          title={`Artwork on page ${currentPage}`}
          help={`Artwork edits target current logical page ${currentPage}, not the multi-page selection. Shared artwork changes on every page. ${LAYER_HELP}`}
        >
          {importControls}
        </ArtworkSectionHeader>
        {importBody}
        {pagePlacements.length > 0 && (
          <ArtworkList {...props} artwork={artwork} placements={pagePlacements} global={false} />
        )}
        {selectedEditor(false)}
      </section>
      {globalSection}
    </section>
  )
}
