import assert from "node:assert/strict"
import test from "node:test"
import { type Artwork, type ArtworkPlacement, normalizeArtwork } from "./artwork.ts"
import { createNotebookDocument } from "./notebook-document.ts"
import { createPageSurface } from "./page-surface.ts"
import { initialSettings } from "./settings.ts"

const image: ArtworkPlacement = {
  id: "picture",
  assetId: "asset",
  x: 5,
  y: 8,
  width: 40,
  height: 20,
  rotation: 0,
}
const artwork: Artwork = {
  assets: {
    asset: {
      id: "asset",
      name: "Picture",
      src: "data:image/png;base64,YQ==",
      width: 400,
      height: 200,
    },
  },
  global: [image],
  pages: { 2: [{ ...image, id: "local", x: 25 }] },
}

test("global artwork follows mirrored gutters while independent placements stay on their page", () => {
  const settings = { ...initialSettings, gutterMargin: 13, artwork }
  const first = createPageSurface(settings, 1, [], false)
  const second = createPageSurface(settings, 2, [], false)
  assert.deepEqual(
    first.images.map((item) => item.id),
    ["picture"],
  )
  assert.deepEqual(
    second.images.map((item) => item.id),
    ["picture", "local"],
  )
  assert.equal(first.images[0].x - first.artworkBounds.x, image.x)
  assert.equal(second.images[0].x - second.artworkBounds.x, image.x)
  assert.equal(first.images[0].x - second.images[0].x, 13)
})

test("rotated oversized artwork fits tighter page margins without distortion or destructive resizing", () => {
  const original = { ...image, x: -50, y: 900, width: 400, height: 200, rotation: 37 }
  const settings = {
    ...initialSettings,
    artwork: { ...artwork, global: [original] },
    pageAppearanceOverrides: { 1: { margin: 25 } },
  }
  const { images, artworkBounds: bounds } = createPageSurface(settings, 1, [], false)
  const fitted = images[0]
  const angle = (fitted.rotation * Math.PI) / 180
  const center = { x: fitted.x + fitted.width / 2, y: fitted.y + fitted.height / 2 }
  for (const x of [-fitted.width / 2, fitted.width / 2]) {
    for (const y of [-fitted.height / 2, fitted.height / 2]) {
      const cornerX = center.x + x * Math.cos(angle) - y * Math.sin(angle)
      const cornerY = center.y + x * Math.sin(angle) + y * Math.cos(angle)
      assert.ok(cornerX >= bounds.x - 1e-9 && cornerX <= bounds.x + bounds.width + 1e-9)
      assert.ok(cornerY >= bounds.y - 1e-9 && cornerY <= bounds.y + bounds.height + 1e-9)
    }
  }
  assert.equal(fitted.width / fitted.height, 2)
  assert.equal(settings.artwork.global[0].width, 400)
})

test("artwork recovery rejects external image sources and dangling placements", () => {
  const recovered = normalizeArtwork({
    ...artwork,
    assets: {
      ...artwork.assets,
      remote: { ...artwork.assets.asset, id: "remote", src: "https://example.com/tracker.svg" },
    },
    global: [image, { ...image, id: "remote-image", assetId: "remote" }],
  })
  assert.deepEqual(recovered, artwork)
  assert.deepEqual(normalizeArtwork(undefined), { assets: {}, global: [], pages: {} })
})

test("separate punch guides never inherit global or independent artwork", () => {
  const document = createNotebookDocument({
    ...initialSettings,
    artwork,
    punchHolePlacement: "separate",
  })
  assert.ok(document.guide)
  assert.deepEqual(createPageSurface(document.guide.settings, 2, [], true).images, [])
})
