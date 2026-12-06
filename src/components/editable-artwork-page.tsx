import {
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent,
  useId,
  useRef,
  useState,
} from "react"

import {
  artworkPlacementFromImage,
  keyboardArtworkPlacement,
  updatePlacements,
} from "@/components/artwork-editing"
import type { ArtworkEditorProps, ArtworkSelection } from "@/components/artwork-editor"
import { PageSvg } from "@/components/notebook-page"
import {
  type ArtworkBounds,
  type ArtworkPlacement,
  fitArtwork,
  pruneArtwork,
  type ResolvedArtwork,
} from "@/lib/artwork"
import { createPageSurface } from "@/lib/page-surface"
import type { Settings } from "@/lib/settings"

export type EditableArtworkPageProps = ComponentProps<typeof PageSvg> &
  Pick<
    ArtworkEditorProps,
    | "editingDefaults"
    | "artworkSelection"
    | "onArtworkSelectionChange"
    | "artworkAspectRatioLocked"
    | "onSettingsChange"
  > & { interactive: boolean }

type Gesture = {
  settings: Settings
  selection: NonNullable<ArtworkSelection>
  original: ArtworkPlacement
  placement: ArtworkPlacement
  bounds: ArtworkBounds
  start: DOMPoint
  inverse: DOMMatrix
  mode: "move" | "resize"
  locked: boolean
  pointerId: number
  editingDefaults: boolean
}

function gesturePlacement(gesture: Gesture, clientX: number, clientY: number) {
  const point = new DOMPoint(clientX, clientY).matrixTransform(gesture.inverse)
  const dx = point.x - gesture.start.x
  const dy = point.y - gesture.start.y
  const original = gesture.original
  if (dx === 0 && dy === 0) return original
  if (gesture.mode === "move") {
    return fitArtwork({ ...original, x: original.x + dx, y: original.y + dy }, gesture.bounds)
  }
  const angle = (original.rotation * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const localX = dx * cos + dy * sin
  const localY = -dx * sin + dy * cos
  let width = Math.max(0.1, original.width + localX)
  let height = Math.max(0.1, original.height + localY)
  if (gesture.locked) {
    const scale = Math.max(
      0.1 / Math.min(original.width, original.height),
      1 +
        (localX * original.width + localY * original.height) /
          (original.width ** 2 + original.height ** 2),
    )
    width = original.width * scale
    height = original.height * scale
  }
  const dw = (width - original.width) / 2
  const dh = (height - original.height) / 2
  return fitArtwork(
    {
      ...original,
      x: original.x + dw * cos - dh * sin - dw,
      y: original.y + dw * sin + dh * cos - dh,
      width,
      height,
    },
    gesture.bounds,
  )
}

function isGestureCurrent(
  gesture: Gesture | null,
  settings: Settings,
  selection: ArtworkSelection,
  editingDefaults: boolean,
  interactive: boolean,
): gesture is Gesture {
  if (!gesture || !selection) return false
  return (
    gesture.settings === settings &&
    gesture.editingDefaults === editingDefaults &&
    gesture.selection.id === selection.id &&
    gesture.selection.global === selection.global &&
    interactive
  )
}

function gestureCommitPlacement(gesture: Gesture, clientX: number, clientY: number) {
  const next = gesturePlacement(gesture, clientX, clientY)
  const original = gesture.original
  if (
    next.x === original.x &&
    next.y === original.y &&
    next.width === original.width &&
    next.height === original.height
  )
    return null
  return next
}

export function EditableArtworkPage({
  editingDefaults,
  artworkSelection,
  onArtworkSelectionChange,
  artworkAspectRatioLocked,
  onSettingsChange,
  interactive,
  ...pageProps
}: EditableArtworkPageProps) {
  const { settings, logicalPage } = pageProps
  const instructionsId = useId()
  const overlay = useRef<SVGSVGElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const [transient, setTransient] = useState<Gesture | null>(null)
  const draft = isGestureCurrent(
    transient,
    settings,
    artworkSelection,
    editingDefaults,
    interactive,
  )
    ? transient
    : null
  const shownSettings = draft
    ? {
        ...settings,
        artwork: updatePlacements(settings.artwork, logicalPage, draft.selection.global, (images) =>
          images.map((image) => (image.id === draft.selection.id ? draft.placement : image)),
        ),
      }
    : settings
  const surface = createPageSurface(shownSettings, logicalPage, [], false)
  const bounds = surface.artworkBounds
  const { pageSize } = surface.metrics
  const selectedImage = surface.images.find(
    (image) =>
      artworkSelection &&
      image.id === artworkSelection.id &&
      image.global === artworkSelection.global &&
      (!editingDefaults || image.global),
  )

  function cancelGesture() {
    gesture.current = null
    setTransient(null)
  }

  function beginGesture(
    event: PointerEvent<HTMLButtonElement>,
    image: ResolvedArtwork,
    mode: Gesture["mode"],
  ) {
    if (event.button !== 0 || !event.isPrimary) return
    const matrix = overlay.current?.getScreenCTM()
    if (!matrix) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.focus()
    event.currentTarget.setPointerCapture(event.pointerId)
    const inverse = matrix.inverse()
    const selection = { id: image.id, global: image.global }
    const original = artworkPlacementFromImage(image, bounds)
    gesture.current = {
      settings,
      selection,
      original,
      placement: original,
      bounds,
      start: new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse),
      inverse,
      mode,
      locked: artworkAspectRatioLocked,
      pointerId: event.pointerId,
      editingDefaults,
    }
    onArtworkSelectionChange(selection)
  }

  function moveGesture(event: PointerEvent<SVGSVGElement>) {
    const current = gesture.current
    if (!current || current.pointerId !== event.pointerId) return
    if (!isGestureCurrent(current, settings, artworkSelection, editingDefaults, interactive)) {
      cancelGesture()
      return
    }
    current.placement = gesturePlacement(current, event.clientX, event.clientY)
    setTransient({ ...current })
  }

  function finishGesture(event: PointerEvent<SVGSVGElement>) {
    const current = gesture.current
    if (!current || current.pointerId !== event.pointerId) return
    cancelGesture()
    if (!isGestureCurrent(current, settings, artworkSelection, editingDefaults, interactive)) return
    const next = gestureCommitPlacement(current, event.clientX, event.clientY)
    if (!next) return
    onSettingsChange(
      "artwork",
      updatePlacements(settings.artwork, logicalPage, current.selection.global, (images) =>
        images.map((image) => (image.id === current.selection.id ? next : image)),
      ),
    )
  }

  function keyboardEdit(
    event: KeyboardEvent<HTMLButtonElement>,
    image: ResolvedArtwork,
    resizing: boolean,
  ) {
    switch (event.key) {
      case "Escape":
        event.preventDefault()
        cancelGesture()
        onArtworkSelectionChange(null)
        return
      case "Enter":
      case " ":
        event.preventDefault()
        onArtworkSelectionChange({ id: image.id, global: image.global })
        return
      case "Delete":
      case "Backspace":
        event.preventDefault()
        cancelGesture()
        onSettingsChange(
          "artwork",
          pruneArtwork(
            updatePlacements(settings.artwork, logicalPage, image.global, (items) =>
              items.filter((item) => item.id !== image.id),
            ),
          ),
        )
        onArtworkSelectionChange(null)
        return
    }
    const next = keyboardArtworkPlacement(image, bounds, event, resizing, artworkAspectRatioLocked)
    if (!next) return
    event.preventDefault()
    cancelGesture()
    onArtworkSelectionChange({ id: image.id, global: image.global })
    onSettingsChange(
      "artwork",
      updatePlacements(settings.artwork, logicalPage, image.global, (items) =>
        items.map((item) => (item.id === image.id ? next : item)),
      ),
    )
  }

  return (
    <div
      className="relative h-full w-full"
      onPointerDown={() => {
        if (interactive) {
          cancelGesture()
          onArtworkSelectionChange(null)
        }
      }}
    >
      <PageSvg {...pageProps} settings={shownSettings} />
      {interactive && surface.images.length > 0 && (
        <svg
          ref={overlay}
          viewBox={`0 0 ${pageSize.width} ${pageSize.height}`}
          className="absolute inset-0 h-full w-full print:hidden"
          style={{ pointerEvents: "none" }}
          aria-describedby={instructionsId}
          onPointerMove={moveGesture}
          onPointerUp={finishGesture}
          onPointerCancel={cancelGesture}
          onLostPointerCapture={cancelGesture}
        >
          <title>Artwork controls for page {logicalPage}</title>
          <desc id={instructionsId}>
            Select artwork with Enter or Space. Arrow keys move one millimeter; hold Shift for ten.
            The resize handle uses arrow keys to resize. Delete removes artwork. Escape cancels a
            drag or clears selection. Shared artwork changes on every page.
          </desc>
          {selectedImage && (
            <>
              <rect
                {...bounds}
                fill="none"
                stroke="var(--ink-soft)"
                strokeWidth={1}
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
              />
              <rect
                x={selectedImage.x}
                y={selectedImage.y}
                width={selectedImage.width}
                height={selectedImage.height}
                transform={`rotate(${selectedImage.rotation} ${selectedImage.x + selectedImage.width / 2} ${selectedImage.y + selectedImage.height / 2})`}
                fill="none"
                stroke="var(--ink)"
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            </>
          )}
          {surface.images
            .filter((image) => !editingDefaults || image.global)
            .map((image) => (
              <foreignObject
                key={`${image.global}:${image.id}`}
                x={image.x}
                y={image.y}
                width={image.width}
                height={image.height}
                transform={`rotate(${image.rotation} ${image.x + image.width / 2} ${image.y + image.height / 2})`}
              >
                <button
                  type="button"
                  aria-label={`${image.asset.name}, ${image.global ? "shared on every page" : `page ${logicalPage}`} artwork`}
                  aria-pressed={selectedImage === image}
                  aria-describedby={instructionsId}
                  className="block h-full w-full border border-transparent bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-primary focus-visible:-outline-offset-2"
                  style={{
                    pointerEvents: "all",
                    cursor: "move",
                    touchAction: "none",
                  }}
                  onClick={() => onArtworkSelectionChange({ id: image.id, global: image.global })}
                  onPointerDown={(event) => beginGesture(event, image, "move")}
                  onKeyDown={(event) => keyboardEdit(event, image, false)}
                />
              </foreignObject>
            ))}
          {selectedImage && (
            <>
              <foreignObject
                x={selectedImage.x + selectedImage.width - 2}
                y={selectedImage.y + selectedImage.height - 2}
                width={4}
                height={4}
                transform={`rotate(${selectedImage.rotation} ${selectedImage.x + selectedImage.width / 2} ${selectedImage.y + selectedImage.height / 2})`}
              >
                <button
                  type="button"
                  aria-label={`Resize ${selectedImage.asset.name}`}
                  aria-describedby={instructionsId}
                  className="block h-full w-full border-0 bg-transparent p-0 focus-visible:outline-[0.5px] focus-visible:outline-ink"
                  style={{ pointerEvents: "all", cursor: "nwse-resize", touchAction: "none" }}
                  onPointerDown={(event) => beginGesture(event, selectedImage, "resize")}
                  onKeyDown={(event) => keyboardEdit(event, selectedImage, true)}
                />
              </foreignObject>
              <rect
                x={selectedImage.x + selectedImage.width - 1.3}
                y={selectedImage.y + selectedImage.height - 1.3}
                width={2.6}
                height={2.6}
                transform={`rotate(${selectedImage.rotation} ${selectedImage.x + selectedImage.width / 2} ${selectedImage.y + selectedImage.height / 2})`}
                fill="var(--mark)"
                stroke="var(--ink)"
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
              />
            </>
          )}
        </svg>
      )}
    </div>
  )
}
