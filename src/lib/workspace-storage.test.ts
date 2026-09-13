import assert from "node:assert/strict"
import test from "node:test"
import { initialSettings } from "./settings.ts"
import { readWorkspace, WORKSPACE_STORAGE_KEY, writeWorkspace } from "./workspace-storage.ts"

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() {
      return values.size
    },
    clear() {
      values.clear()
    },
    getItem(key) {
      return values.get(key) ?? null
    },
    key(index) {
      return [...values.keys()][index] ?? null
    },
    removeItem(key) {
      values.delete(key)
    },
    setItem(key, value) {
      values.set(key, value)
    },
  }
}

test("draft recovery preserves the named notebook and its page customizations", () => {
  const storage = memoryStorage()
  const draft = {
    name: "Recovered journal",
    settings: {
      ...initialSettings,
      pageAppearanceOverrides: { 3: { lineSpacing: 7 } },
      artwork: {
        assets: {
          logo: {
            id: "logo",
            name: "Logo.svg",
            src: "data:image/svg+xml;base64,PHN2Zy8+",
            width: 40,
            height: 20,
          },
        },
        global: [{ id: "shared", assetId: "logo", x: 5, y: 3, width: 20, height: 10, rotation: 0 }],
        pages: {
          3: [{ id: "local", assetId: "logo", x: 10, y: 20, width: 30, height: 15, rotation: 45 }],
        },
      },
    },
  }
  assert.equal(writeWorkspace(draft, storage).ok, true)
  assert.deepEqual(readWorkspace(storage), { ok: true, value: draft })
  storage.setItem(WORKSPACE_STORAGE_KEY, "{broken")
  assert.equal(readWorkspace(storage).ok, false)
  assert.equal(storage.getItem(WORKSPACE_STORAGE_KEY), "{broken")
})

test("failed persistence reports failure without replacing the last recoverable draft", () => {
  const storage = memoryStorage()
  const original = { name: "Saved draft", settings: initialSettings }
  writeWorkspace(original, storage)
  storage.setItem = () => {
    throw new Error("Quota exceeded")
  }
  assert.equal(writeWorkspace({ ...original, name: "Unsaved change" }, storage).ok, false)
  assert.deepEqual(readWorkspace(storage), { ok: true, value: original })
})
