export type ArtworkAsset = {
  id: string
  name: string
  src: string
  width: number
  height: number
}

export type ArtworkPlacement = {
  id: string
  assetId: string
  x: number
  y: number
  width: number
  height: number
  rotation: number
}

export type Artwork = {
  assets: Record<string, ArtworkAsset>
  global: ArtworkPlacement[]
  pages: Record<number, ArtworkPlacement[]>
}

export type ArtworkBounds = { x: number; y: number; width: number; height: number }
export type ResolvedArtwork = ArtworkPlacement & { asset: ArtworkAsset; global: boolean }

/** Keep the entire rotated image inside the content rectangle, without distorting it. */
export function fitArtwork(
  placement: ArtworkPlacement,
  bounds: { width: number; height: number },
): ArtworkPlacement {
  const rotation = ((placement.rotation % 360) + 360) % 360
  const angle = (rotation * Math.PI) / 180
  const cos = Math.abs(Math.cos(angle))
  const sin = Math.abs(Math.sin(angle))
  const rotatedWidth = placement.width * cos + placement.height * sin
  const rotatedHeight = placement.width * sin + placement.height * cos
  const scale = Math.max(0, Math.min(1, bounds.width / rotatedWidth, bounds.height / rotatedHeight))
  const width = placement.width * scale
  const height = placement.height * scale
  const halfWidth = (width * cos + height * sin) / 2
  const halfHeight = (width * sin + height * cos) / 2
  const centerX = Math.max(
    halfWidth,
    Math.min(bounds.width - halfWidth, placement.x + placement.width / 2),
  )
  const centerY = Math.max(
    halfHeight,
    Math.min(bounds.height - halfHeight, placement.y + placement.height / 2),
  )
  return { ...placement, rotation, width, height, x: centerX - width / 2, y: centerY - height / 2 }
}

export function resolveArtwork(
  artwork: Artwork,
  page: number,
  bounds: ArtworkBounds,
): ResolvedArtwork[] {
  if (bounds.width <= 0 || bounds.height <= 0) return []
  const resolve = (placements: ArtworkPlacement[], global: boolean): ResolvedArtwork[] =>
    placements.flatMap((placement) => {
      const asset = artwork.assets[placement.assetId]
      if (!asset) return []
      const fitted = fitArtwork(placement, bounds)
      return [{ ...fitted, x: fitted.x + bounds.x, y: fitted.y + bounds.y, asset, global }]
    })
  return [...resolve(artwork.global, true), ...resolve(artwork.pages[page] ?? [], false)]
}

export function pruneArtwork(artwork: Artwork): Artwork {
  const used = new Set(
    [...artwork.global, ...Object.values(artwork.pages).flat()].map((image) => image.assetId),
  )
  return {
    ...artwork,
    assets: Object.fromEntries(Object.entries(artwork.assets).filter(([id]) => used.has(id))),
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function positive(value: unknown): value is number {
  return finite(value) && value > 0
}

function assetValue(value: unknown): value is ArtworkAsset {
  if (!record(value)) return false
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.src === "string" &&
    /^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/.test(value.src) &&
    positive(value.width) &&
    positive(value.height)
  )
}

function placementValue(value: unknown): value is ArtworkPlacement {
  if (!record(value)) return false
  return (
    typeof value.id === "string" &&
    typeof value.assetId === "string" &&
    finite(value.x) &&
    finite(value.y) &&
    finite(value.rotation) &&
    positive(value.width) &&
    positive(value.height)
  )
}

function normalizePlacements(raw: unknown, assets: Artwork["assets"]): ArtworkPlacement[] {
  if (!Array.isArray(raw)) return []
  const ids = new Set<string>()
  return raw
    .filter((value): value is ArtworkPlacement => {
      if (!placementValue(value) || !Object.hasOwn(assets, value.assetId) || ids.has(value.id))
        return false
      ids.add(value.id)
      return true
    })
    .map(({ id, assetId, x, y, width, height, rotation }) => ({
      id,
      assetId,
      x,
      y,
      width,
      height,
      rotation,
    }))
}

export function normalizeArtwork(raw: unknown): Artwork {
  if (!record(raw)) return { assets: {}, global: [], pages: {} }
  const assets = Object.fromEntries(
    Object.entries(record(raw.assets) ? raw.assets : {})
      .filter(([id, value]) => assetValue(value) && value.id === id)
      .map(([id, value]) => {
        const asset = value as ArtworkAsset
        return [
          id,
          { id, name: asset.name, src: asset.src, width: asset.width, height: asset.height },
        ]
      }),
  )
  const pages = Object.fromEntries(
    Object.entries(record(raw.pages) ? raw.pages : {})
      .filter(([page]) => /^[1-9]\d*$/.test(page) && Number.isSafeInteger(Number(page)))
      .map(([page, placements]) => [page, normalizePlacements(placements, assets)]),
  )
  return pruneArtwork({ assets, global: normalizePlacements(raw.global, assets), pages })
}
