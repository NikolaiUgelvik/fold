import {
  type Artwork,
  type ArtworkBounds,
  type ArtworkPlacement,
  fitArtwork,
  type ResolvedArtwork,
} from "@/lib/artwork"
import { createPageSurface } from "@/lib/page-surface"
import type { Settings } from "@/lib/settings"

export function artworkPlacements(artwork: Artwork, page: number, global: boolean) {
  return global ? artwork.global : (artwork.pages[page] ?? [])
}

function replaceArtworkPlacements(
  artwork: Artwork,
  page: number,
  global: boolean,
  placements: ArtworkPlacement[],
): Artwork {
  if (global) return { ...artwork, global: placements }
  const pages = { ...artwork.pages }
  if (placements.length) pages[page] = placements
  else delete pages[page]
  return { ...artwork, pages }
}

export function updatePlacements(
  artwork: Artwork,
  page: number,
  global: boolean,
  update: (placements: ArtworkPlacement[]) => ArtworkPlacement[],
): Artwork {
  return replaceArtworkPlacements(
    artwork,
    page,
    global,
    update(artworkPlacements(artwork, page, global)),
  )
}

export function artworkBoundsFor(settings: Settings, page: number) {
  return createPageSurface(settings, page, [], false).artworkBounds
}

export function artworkPlacementFromImage(
  image: ResolvedArtwork,
  bounds: ArtworkBounds,
): ArtworkPlacement {
  return {
    id: image.id,
    assetId: image.assetId,
    x: image.x - bounds.x,
    y: image.y - bounds.y,
    width: image.width,
    height: image.height,
    rotation: image.rotation,
  }
}

const arrowDirections: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

function resizeArtworkByKeyboard(
  placement: ArtworkPlacement,
  dx: number,
  dy: number,
  locked: boolean,
) {
  const width = placement.width
  const height = placement.height
  placement.width = Math.max(0.1, placement.width + dx)
  placement.height = Math.max(0.1, placement.height + dy)
  if (!locked) return
  if (dx) placement.height = (placement.width * height) / width
  else placement.width = (placement.height * width) / height
}

export function keyboardArtworkPlacement(
  image: ResolvedArtwork,
  bounds: ArtworkBounds,
  event: { key: string; shiftKey: boolean },
  resizing: boolean,
  locked: boolean,
): ArtworkPlacement | null {
  if (!Object.hasOwn(arrowDirections, event.key)) return null
  const direction = arrowDirections[event.key]
  const step = event.shiftKey ? 10 : 1
  const dx = direction.x * step
  const dy = direction.y * step
  const next = artworkPlacementFromImage(image, bounds)
  if (resizing) resizeArtworkByKeyboard(next, dx, dy, locked)
  else {
    next.x += dx
    next.y += dy
  }
  return fitArtwork(next, bounds)
}
