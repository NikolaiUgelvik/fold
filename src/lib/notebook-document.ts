import {
  createImposition,
  getFoldedSheetSides,
  type ImpositionSide,
  isFoldedBinding,
} from "./imposition.ts"
import { getPageLayout } from "./page-layout.ts"
import { getPaperSize } from "./paper.ts"
import { getActivePunchHoleSets, showsPunchHoles, usesSeparatePunchGuide } from "./punch-holes.ts"
import type { IdentifiedHoleSet, Settings } from "./settings.ts"

export interface NotebookDocumentKernel {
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
}

export interface NotebookDocument extends NotebookDocumentKernel {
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

export type NotebookDocumentConstructionSettings = Pick<
  Settings,
  | "binding"
  | "paper"
  | "yotsumeOrientation"
  | "yotsumeTwoUp"
  | "cutAndFold"
  | "signatures"
  | "sheets"
>

export function createNotebookDocumentKernel(
  settings: NotebookDocumentConstructionSettings,
): NotebookDocumentKernel {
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
  const pages = new Set<number>()
  const signatures = new Set<number>()
  for (const side of sides) {
    for (const foldedSide of getFoldedSheetSides(side)) signatures.add(foldedSide.signature)
    for (const page of side.pages) pages.add(page)
  }

  return {
    pageLayout,
    pageSize: pageLayout.page,
    sides,
    totalPages: pages.size,
    signatureCount: signatures.size,
    pageName:
      settings.binding === "yotsume"
        ? settings.yotsumeTwoUp
          ? paper.pageName
          : paper.sheetName
        : settings.cutAndFold
          ? paper.cutPageName
          : paper.pageName,
  }
}

export function createNotebookDocument(
  settings: Settings,
  kernel = createNotebookDocumentKernel(settings),
): NotebookDocument {
  const separateGuide = usesSeparatePunchGuide(settings.punchHolePlacement)
  const punchHolePages = new Set<number>()
  const cutAndFold = isFoldedBinding(settings.binding) && settings.cutAndFold
  const foldedSheetCount = settings.sheets * (cutAndFold ? 2 : 1)
  for (const printedSide of kernel.sides) {
    const sides = getFoldedSheetSides(printedSide)
    for (const side of sides) {
      if (!showsPunchHoles(settings.punchHolePlacement, side, foldedSheetCount)) continue
      for (const page of side.pages) punchHolePages.add(page)
    }
  }

  return {
    ...kernel,
    punchHoleSets: getActivePunchHoleSets(
      settings.punchHoleSets,
      isFoldedBinding(settings.binding),
    ),
    punchHolePages,
    guide: separateGuide ? createPunchGuide(settings, kernel.sides) : null,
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

export function createPrintPageViewModel(logicalPage: number, showPunchHoles: boolean) {
  return { logicalPage, showPunchHoles, paperColor: "none" as const }
}
