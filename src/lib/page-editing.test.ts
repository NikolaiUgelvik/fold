import assert from "node:assert/strict"
import test from "node:test"

import type { CustomPage } from "./custom-pages.ts"
import { changeSelectedTemplate, editSudokuSelection } from "./page-editing.ts"
import { solveSudoku } from "./sudoku.ts"

const PUZZLE = "530070000600195000098000060800060003400803001700020006060000280000419005000080079"
const SOLUTION = solveSudoku(PUZZLE) ?? ""

test("Sudoku solutions template converts a puzzle page to its solved boards", () => {
  const customPages: Record<number, CustomPage> = {
    1: { type: "sudoku", difficulty: "medium", boards: [PUZZLE] },
  }
  const next = changeSelectedTemplate(customPages, [1], "sudoku-solution")
  assert.deepEqual(next[1], {
    type: "sudoku-solution",
    difficulty: "medium",
    boards: [SOLUTION],
  })
  assert.equal(customPages[1].type, "sudoku")
})

test("Sudoku solutions template generates a completed board on other pages", () => {
  const customPages: Record<number, CustomPage> = {
    2: { type: "title", title: "Title", subtitle: "Sub" },
  }
  const next = changeSelectedTemplate(customPages, [2], "sudoku-solution")
  const page = next[2]
  assert.ok(page)
  assert.equal(page.type, "sudoku-solution")
  if (page.type !== "sudoku-solution") return
  assert.equal(page.difficulty, "easy")
  assert.equal(page.boards.length, 1)
  assert.match(page.boards[0], /^[1-9]{81}$/)
})

test("copy edits take boards and difficulty from the source page by page type", () => {
  const customPages: Record<number, CustomPage> = {
    1: { type: "sudoku", difficulty: "hard", boards: [PUZZLE] },
    2: { type: "sudoku-solution", difficulty: "easy", boards: [SOLUTION] },
    3: { type: "sudoku", difficulty: "medium", boards: [PUZZLE] },
    4: { type: "sudoku-solution", difficulty: "medium", boards: [SOLUTION] },
  }
  const cases = [
    {
      target: 2,
      source: 1,
      expected: { type: "sudoku-solution", difficulty: "hard", boards: [SOLUTION] },
    },
    {
      target: 2,
      source: 4,
      expected: { type: "sudoku-solution", difficulty: "medium", boards: [SOLUTION] },
    },
    { target: 3, source: 4, expected: { type: "sudoku", difficulty: "medium", boards: [PUZZLE] } },
    { target: 3, source: 1, expected: { type: "sudoku", difficulty: "hard", boards: [PUZZLE] } },
  ]
  for (const { target, source, expected } of cases) {
    const page = editSudokuSelection(customPages, [target], { type: "copy", sourcePage: source })[
      target
    ]
    assert.deepEqual(page, expected)
  }
})

test("copying from a non-Sudoku page reports a clear error", () => {
  const customPages: Record<number, CustomPage> = {
    1: { type: "title", title: "Title", subtitle: "Sub" },
    2: { type: "sudoku-solution", difficulty: "easy", boards: [SOLUTION] },
  }
  assert.throws(
    () => editSudokuSelection(customPages, [2], { type: "copy", sourcePage: 1 }),
    /Select a Sudoku page/,
  )
})

test("count and difficulty edits apply to solution pages", () => {
  const customPages: Record<number, CustomPage> = {
    1: { type: "sudoku-solution", difficulty: "easy", boards: [SOLUTION] },
  }
  const grown = editSudokuSelection(customPages, [1], { type: "count", count: 2 })
  const grownPage = grown[1]
  if (grownPage.type !== "sudoku-solution") throw new Error("unexpected template")
  assert.equal(grownPage.boards.length, 2)
  assert.equal(grownPage.boards[0], SOLUTION)
  assert.match(grownPage.boards[1], /^[1-9]{81}$/)
  assert.notEqual(grownPage.boards[1], SOLUTION)

  const reworked = editSudokuSelection(grown, [1], { type: "difficulty", difficulty: "hard" })
  const reworkedPage = reworked[1]
  if (reworkedPage.type !== "sudoku-solution") throw new Error("unexpected template")
  assert.equal(reworkedPage.difficulty, "hard")
  assert.equal(reworkedPage.boards.length, 2)
  assert.ok(reworkedPage.boards.every((board) => /^[1-9]{81}$/.test(board)))
})
