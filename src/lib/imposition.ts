export type Binding = "coptic" | "saddle" | "yotsume"
export type FoldedBinding = Exclude<Binding, "yotsume">

export function isFoldedBinding(binding: Binding): binding is FoldedBinding {
  return binding !== "yotsume"
}

export interface SignaturePosition {
  signature: number
  sheet: number
}

export interface SignatureSide extends SignaturePosition {
  side: "front" | "back"
  pages: number[]
  foldedSheets?: never
}

export interface CutStackSide {
  signature?: never
  /** Global printer-sheet number; each half has its own Signature ownership. */
  sheet: number
  side: "front" | "back"
  pages: number[]
  foldedSheets: [SignaturePosition, SignaturePosition]
}

export type ImpositionSide = SignatureSide | CutStackSide

export type PrintPass = "all" | "fronts" | "backs" | "backs-reversed" | "guide"

const printPasses = {
  all: { side: null, reversed: false },
  fronts: { side: "front", reversed: false },
  backs: { side: "back", reversed: false },
  "backs-reversed": { side: "back", reversed: true },
  guide: { side: undefined, reversed: false },
} as const satisfies Record<
  PrintPass,
  { side: ImpositionSide["side"] | null | undefined; reversed: boolean }
>

export function getPrintSides(sides: ImpositionSide[], pass: PrintPass) {
  const metadata = printPasses[pass]
  if (metadata.side === null) return sides
  if (metadata.side === undefined) return []
  const selected = sides.filter((side) => side.side === metadata.side)
  return metadata.reversed ? selected.reverse() : selected
}

export function getPrintPages(sides: ImpositionSide[], pass: PrintPass) {
  return getPrintSides(sides, pass).flatMap((side) => side.pages)
}

function positiveInteger(value: number, name: string) {
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`${name} must be a positive integer`)
  }
  return value
}

function getSidePages(
  binding: Binding,
  twoUp: boolean,
  firstLeaf: number,
  foldedPages: number[],
  reverse = false,
) {
  if (isFoldedBinding(binding)) return foldedPages
  const pages = twoUp ? [firstLeaf, firstLeaf + 2] : [firstLeaf]
  return reverse ? pages.reverse() : pages
}

export function getFoldedSheetSides(side: ImpositionSide): SignatureSide[] {
  if (!side.foldedSheets) return [side]
  return side.foldedSheets.map((position, row) => ({
    ...position,
    side: side.side,
    pages: side.pages.slice(row * 2, row * 2 + 2),
  }))
}

function getFoldedSheetPosition(index: number, sheetsPerSignature: number): SignaturePosition {
  return {
    signature: Math.floor(index / sheetsPerSignature) + 1,
    sheet: (index % sheetsPerSignature) + 1,
  }
}

function appendFoldedPages(
  pages: number[],
  position: SignaturePosition,
  sheetsPerSignature: number,
  side: ImpositionSide["side"],
) {
  const first = (position.signature - 1) * sheetsPerSignature * 4 + 1
  const last = first + sheetsPerSignature * 4 - 1
  const offset = (position.sheet - 1) * 2
  if (side === "front") pages.push(last - offset, first + offset)
  else pages.push(first + offset + 1, last - offset - 1)
}

function createCutStackImposition(signatureCount: number, printerSheetsPerSignature: number) {
  const printerSheetCount = signatureCount * printerSheetsPerSignature
  const foldedSheetsPerSignature = printerSheetsPerSignature * 2
  const sides: CutStackSide[] = []
  for (let index = 0; index < printerSheetCount; index++) {
    // Cutting the full stack yields two consecutive runs of Folded Sheets.
    const foldedSheets: CutStackSide["foldedSheets"] = [
      getFoldedSheetPosition(index, foldedSheetsPerSignature),
      getFoldedSheetPosition(index + printerSheetCount, foldedSheetsPerSignature),
    ]
    for (const side of ["front", "back"] as const) {
      const pages: number[] = []
      for (const position of foldedSheets) {
        appendFoldedPages(pages, position, foldedSheetsPerSignature, side)
      }
      sides.push({ sheet: index + 1, side, pages, foldedSheets })
    }
  }
  return sides
}

export function createImposition({
  binding,
  signatures,
  sheetsPerSignature,
  twoUp = false,
  cutAndFold = false,
}: {
  binding: Binding
  signatures: number
  sheetsPerSignature: number
  twoUp?: boolean
  cutAndFold?: boolean
}): ImpositionSide[] {
  const sheets = positiveInteger(sheetsPerSignature, "sheetsPerSignature")
  const signatureCount = binding === "coptic" ? positiveInteger(signatures, "signatures") : 1
  if (isFoldedBinding(binding) && cutAndFold) {
    return createCutStackImposition(signatureCount, sheets)
  }
  const pagesPerSignature = sheets * 4
  const sides: ImpositionSide[] = []

  for (let signature = 0; signature < signatureCount; signature += 1) {
    const first = signature * pagesPerSignature + 1
    const last = first + pagesPerSignature - 1

    for (let sheet = 0; sheet < sheets; sheet += 1) {
      const firstLeaf = first + sheet * (twoUp ? 4 : 2)
      const foldedOffset = sheet * 2
      const frontPages = getSidePages(binding, twoUp, firstLeaf, [
        last - foldedOffset,
        first + foldedOffset,
      ])
      const backPages = getSidePages(
        binding,
        twoUp,
        firstLeaf + 1,
        [first + foldedOffset + 1, last - foldedOffset - 1],
        true,
      )
      sides.push({
        signature: signature + 1,
        sheet: sheet + 1,
        side: "front",
        pages: frontPages,
      })
      sides.push({
        signature: signature + 1,
        sheet: sheet + 1,
        side: "back",
        pages: backPages,
      })
    }
  }

  return sides
}
