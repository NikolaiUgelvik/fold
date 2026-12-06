import {
  createImposition,
  getFoldedSheetSides,
  type ImpositionSide,
  isFoldedBinding,
} from "./imposition.ts"
import { getPageLayout } from "./page-layout.ts"
import { getPaperSize } from "./paper.ts"
import { showsPunchHoles } from "./punch-holes.ts"
import type { IdentifiedHoleSet, Settings } from "./settings.ts"

export interface NotebookDocument {
  pageLayout: {
    paper: { width: number; height: number }
    page: { width: number; height: number }
    layout: "side-by-side" | "stacked" | "full" | "four-up"
  }
  pageSize: { width: number; height: number }
  sides: ImpositionSide[]
  totalPages: number
  signatureCount: number
  pageName: string
  punchHoleSets: IdentifiedHoleSet[]
  punchHolePages: Set<number>
  guide: { settings: Settings; pages: number[] } | null
  guideSides: number
}

function createPunchGuide(settings: Settings, sides: ImpositionSide[]) {
  const guideSettings: Settings = {
    ...settings,
    pattern: "blank",
    overlayPattern: "none",
    borderWidth: 0,
    numberVisibility: "none",
    customPages: {},
    pageAppearanceOverrides: {},
    artwork: { assets: {}, global: [], pages: {} },
  }
  return { settings: guideSettings, pages: sides[0]?.pages ?? [] }
}

function collectSides(
  sides: ImpositionSide[],
  placement: Settings["punchHolePlacement"],
  foldedSheetCount: number,
) {
  const pages = new Set<number>()
  const signatures = new Set<number>()
  const punchHolePages = new Set<number>()
  for (const printedSide of sides) {
    for (const page of printedSide.pages) pages.add(page)
    for (const side of getFoldedSheetSides(printedSide)) {
      signatures.add(side.signature)
      if (!showsPunchHoles(placement, side, foldedSheetCount)) continue
      for (const page of side.pages) punchHolePages.add(page)
    }
  }
  return { pages, signatures, punchHolePages }
}

function pageNameFor(settings: Settings, paper: ReturnType<typeof getPaperSize>) {
  if (settings.binding === "yotsume")
    return settings.yotsumeTwoUp ? paper.pageName : paper.sheetName
  return settings.cutAndFold ? paper.cutPageName : paper.pageName
}

export function createNotebookDocument(settings: Settings): NotebookDocument {
  const pageLayout = getPageLayout(
    settings.paper,
    settings.binding,
    settings.yotsumeOrientation,
    settings.yotsumeTwoUp,
    settings.cutAndFold,
  )
  const sides = createImposition({
    binding: settings.binding,
    signatures: settings.signatures,
    sheetsPerSignature: settings.sheets,
    twoUp: settings.yotsumeTwoUp,
    cutAndFold: settings.cutAndFold,
  })
  const paper = getPaperSize(settings.paper)
  const folded = isFoldedBinding(settings.binding)
  const cutAndFold = folded && settings.cutAndFold
  const separateGuide = settings.punchHolePlacement === "separate"
  const foldedSheetCount = settings.sheets * (cutAndFold ? 2 : 1)
  const { pages, signatures, punchHolePages } = collectSides(
    sides,
    settings.punchHolePlacement,
    foldedSheetCount,
  )

  return {
    pageLayout,
    pageSize: pageLayout.page,
    sides,
    totalPages: pages.size,
    signatureCount: signatures.size,
    pageName: pageNameFor(settings, paper),
    punchHoleSets: folded ? settings.punchHoleSets.slice(0, 1) : settings.punchHoleSets,
    punchHolePages,
    guide: separateGuide ? createPunchGuide(settings, sides) : null,
    guideSides: separateGuide ? 1 : 0,
  }
}

export function createPunchGuideViewModel(document: NotebookDocument, shown: boolean) {
  const showGuide = Boolean(document.guide && shown)
  return {
    guide: document.guide,
    sideCount: document.guideSides,
    shown: showGuide,
    toggleLabel: showGuide ? "View pages" : "View guide",
    ariaLabel: showGuide ? "Punch guide preview" : undefined,
  }
}
