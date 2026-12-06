import { initialSettings, type Settings } from "./settings.ts"

export function makeSettings(settings: Partial<Settings> = {}): Settings {
  return { ...initialSettings, pageAppearanceOverrides: {}, customPages: {}, ...settings }
}

// In-memory Storage; set `quota` to make writes throw like a full browser store.
export function memoryStorage(): Storage & { quota: boolean } {
  const values = new Map<string, string>()
  return {
    quota: false,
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
      if (this.quota) throw new Error("QuotaExceededError")
      values.set(key, value)
    },
  }
}
