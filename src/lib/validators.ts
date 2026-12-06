import type { PageAppearance } from "./settings.ts"

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

export function strictNumber(raw: unknown): number | undefined {
  return isFiniteNumber(raw) ? raw : undefined
}

export function strictBoolean(raw: unknown): boolean | undefined {
  return typeof raw === "boolean" ? raw : undefined
}

export function strictHexColor(raw: unknown): string | undefined {
  return typeof raw === "string" && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : undefined
}

export function strictEnum<T extends string>(
  raw: unknown,
  allowed: readonly string[],
): T | undefined {
  return typeof raw === "string" && allowed.includes(raw) ? (raw as T) : undefined
}

const patternValues: readonly PageAppearance["pattern"][] = [
  "dots",
  "cross",
  "lines",
  "grid",
  "graph",
  "fourLine",
  "slant",
  "blank",
]
const numberVisibilityValues: readonly PageAppearance["numberVisibility"][] = [
  "both",
  "right",
  "left",
  "none",
]
const numberPositionValues: readonly PageAppearance["numberPosition"][] = ["outer", "center"]
const overlayPatternValues: readonly PageAppearance["overlayPattern"][] = ["none", "slant"]

// One strict validator per PageAppearance key: base settings apply the
// initialSettings fallback, page overrides keep only valid keys.
export const appearanceValueValidators: {
  [Key in keyof PageAppearance]: (raw: unknown) => PageAppearance[Key] | undefined
} = {
  pattern: (raw) => strictEnum(raw, patternValues),
  overlayPattern: (raw) => strictEnum(raw, overlayPatternValues),
  numberVisibility: (raw) => strictEnum(raw, numberVisibilityValues),
  numberPosition: (raw) => strictEnum(raw, numberPositionValues),
  dotColor: strictHexColor,
  crossColor: strictHexColor,
  lineColor: strictHexColor,
  graphMajorColor: strictHexColor,
  borderColor: strictHexColor,
  numberColor: strictHexColor,
  graphCompleteBlocks: strictBoolean,
  numberBold: strictBoolean,
  numberItalic: strictBoolean,
  numberFont: (raw) => (typeof raw === "string" && raw.trim() !== "" ? raw : undefined),
  dotSize: strictNumber,
  dotSpacing: strictNumber,
  dotMajorEvery: strictNumber,
  dotMajorSize: strictNumber,
  crossHorizontalLength: strictNumber,
  crossVerticalLength: strictNumber,
  crossSpacing: strictNumber,
  crossLineWidth: strictNumber,
  lineWidth: strictNumber,
  lineSpacing: strictNumber,
  fourLineGap: strictNumber,
  slantAngle: strictNumber,
  graphMajorEvery: strictNumber,
  graphMajorLineWidth: strictNumber,
  margin: strictNumber,
  gutterMargin: strictNumber,
  borderWidth: strictNumber,
  numberFontSize: strictNumber,
}

export function normalizeAppearanceValue(
  key: keyof PageAppearance,
  raw: unknown,
): PageAppearance[keyof PageAppearance] | undefined {
  return appearanceValueValidators[key](raw)
}
