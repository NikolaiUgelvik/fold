import type { PageTemplate } from "@/lib/page-editing"
import type { Settings } from "@/lib/settings"

export const patternLabels: Record<Settings["pattern"], string> = {
  dots: "Dot grid",
  cross: "Cross grid (+)",
  lines: "Ruled lines",
  grid: "Square grid",
  graph: "Graph paper",
  fourLine: "Four-line",
  slant: "Slant lines",
  blank: "Blank",
}

export const templateLabels: Record<PageTemplate, string> = {
  default: "Default page",
  title: "Title page",
  "handwriting-index": "Index page (handwriting)",
  index: "Index page",
  sudoku: "Sudoku",
  "sudoku-solution": "Sudoku solutions",
}
