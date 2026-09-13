import type { Artwork, ArtworkAsset } from "./artwork.ts"

const decodedImages = new Map<string, Promise<HTMLImageElement>>()

/** SVG stays in an image context: never insert uploaded markup into the document. */
export function loadArtworkImage(src: string): Promise<HTMLImageElement> {
  const cached = decodedImages.get(src)
  if (cached) return cached
  const image = new Image()
  image.src = src
  const loading = image
    .decode()
    .then(() => image)
    .catch(() => {
      decodedImages.delete(src)
      throw new Error(
        "Could not decode artwork. Use a self-contained SVG, PNG, JPEG, or WebP image",
      )
    })
  // Bound decoded-image retention independently of the number of saved projects.
  if (decodedImages.size >= 32) decodedImages.delete(decodedImages.keys().next().value ?? "")
  decodedImages.set(src, loading)
  return loading
}

function readDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Could not read image"))
    reader.onerror = () => reject(new Error("Could not read image"))
    reader.readAsDataURL(file)
  })
}

function setSvgDimensions(root: Element) {
  const viewBox = root
    .getAttribute("viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map(Number)
  if (viewBox?.length !== 4 || !viewBox.every(Number.isFinite)) return
  if (viewBox[2] <= 0 || viewBox[3] <= 0) return
  if (!root.hasAttribute("width")) root.setAttribute("width", String(viewBox[2]))
  if (!root.hasAttribute("height")) root.setAttribute("height", String(viewBox[3]))
}

async function svgFile(file: File): Promise<Blob> {
  const document = new DOMParser().parseFromString(await file.text(), "image/svg+xml")
  const root = document.documentElement
  if (
    document.querySelector("parsererror") ||
    root.localName !== "svg" ||
    root.namespaceURI !== "http://www.w3.org/2000/svg"
  ) {
    throw new Error("This file is not a valid SVG image")
  }
  // Give viewBox-only artwork intrinsic dimensions so canvas/physical previews can decode it.
  setSvgDimensions(root)
  return new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" })
}

export async function importArtwork(file: File): Promise<ArtworkAsset> {
  if (!["image/svg+xml", "image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    throw new Error("Choose an SVG, PNG, JPEG, or WebP image")
  }
  const src = await readDataUrl(file.type === "image/svg+xml" ? await svgFile(file) : file)
  const image = await loadArtworkImage(src)
  if (!image.naturalWidth || !image.naturalHeight)
    throw new Error("The image has no usable dimensions")
  return {
    id: crypto.randomUUID(),
    name: file.name,
    src,
    width: image.naturalWidth,
    height: image.naturalHeight,
  }
}

export async function ensureArtworkLoaded(artwork: Artwork, pages: number[]): Promise<void> {
  if (pages.length === 0) return
  const assetIds = new Set([
    ...artwork.global.map((image) => image.assetId),
    ...pages.flatMap((page) => (artwork.pages[page] ?? []).map((image) => image.assetId)),
  ])
  await Promise.all([...assetIds].map((id) => loadArtworkImage(artwork.assets[id].src)))
}
