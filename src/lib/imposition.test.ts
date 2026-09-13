import assert from "node:assert/strict"
import test from "node:test"
import {
  createImposition,
  getPrintPages,
  getPrintSides,
  type ImpositionSide,
  isFoldedBinding,
} from "./imposition.ts"

test("imposes folded sheets in signature order", () => {
  assert.deepEqual(createImposition({ binding: "coptic", signatures: 2, sheetsPerSignature: 2 }), [
    { signature: 1, sheet: 1, side: "front", pages: [8, 1] },
    { signature: 1, sheet: 1, side: "back", pages: [2, 7] },
    { signature: 1, sheet: 2, side: "front", pages: [6, 3] },
    { signature: 1, sheet: 2, side: "back", pages: [4, 5] },
    { signature: 2, sheet: 1, side: "front", pages: [16, 9] },
    { signature: 2, sheet: 1, side: "back", pages: [10, 15] },
    { signature: 2, sheet: 2, side: "front", pages: [14, 11] },
    { signature: 2, sheet: 2, side: "back", pages: [12, 13] },
  ])
})

test("selects manual duplex passes", () => {
  const sides = createImposition({ binding: "coptic", signatures: 1, sheetsPerSignature: 2 })

  assert.equal(getPrintSides(sides, "all"), sides)
  for (const [pass, pages] of [
    [
      "fronts",
      [
        [8, 1],
        [6, 3],
      ],
    ],
    [
      "backs",
      [
        [2, 7],
        [4, 5],
      ],
    ],
    [
      "backs-reversed",
      [
        [4, 5],
        [2, 7],
      ],
    ],
  ] as const) {
    assert.deepEqual(
      getPrintSides(sides, pass).map((side) => side.pages),
      pages,
    )
  }
  assert.deepEqual(getPrintSides(sides, "guide"), [])
  assert.deepEqual(getPrintPages(sides, "fronts"), [8, 1, 6, 3])
  assert.deepEqual(getPrintPages(sides, "guide"), [])
  assert.deepEqual(
    sides.map((side) => side.pages),
    [
      [8, 1],
      [2, 7],
      [6, 3],
      [4, 5],
    ],
  )
})

test("classifies folded bindings", () => {
  assert.equal(isFoldedBinding("coptic"), true)
  assert.equal(isFoldedBinding("saddle"), true)
  assert.equal(isFoldedBinding("yotsume"), false)
})

test("saddle stitch always uses one signature", () => {
  assert.equal(
    createImposition({ binding: "saddle", signatures: 9, sheetsPerSignature: 3 }).length,
    6,
  )
})

test("imposes Japanese stab binding as full-sheet leaves", () => {
  assert.deepEqual(createImposition({ binding: "yotsume", signatures: 9, sheetsPerSignature: 2 }), [
    { signature: 1, sheet: 1, side: "front", pages: [1] },
    { signature: 1, sheet: 1, side: "back", pages: [2] },
    { signature: 1, sheet: 2, side: "front", pages: [3] },
    { signature: 1, sheet: 2, side: "back", pages: [4] },
  ])
})

test("optionally imposes Japanese stab binding as two-up cut leaves", () => {
  assert.deepEqual(
    createImposition({ binding: "yotsume", signatures: 9, sheetsPerSignature: 2, twoUp: true }),
    JSON.parse(
      '[{"signature":1,"sheet":1,"side":"front","pages":[1,3]},{"signature":1,"sheet":1,"side":"back","pages":[4,2]},{"signature":1,"sheet":2,"side":"front","pages":[5,7]},{"signature":1,"sheet":2,"side":"back","pages":[8,6]}]',
    ),
  )
})

function cutAndStack(sides: ImpositionSide[], pass: "backs" | "backs-reversed") {
  const fronts = getPrintSides(sides, "fronts")
  const backs = getPrintSides(sides, pass)
  // A reversed back pass feeds the last printed sheet first. Restore sheet 1
  // to the top, front up, before cutting; neither half-pile is turned over.
  const fedFronts = pass === "backs-reversed" ? fronts.toReversed() : fronts
  const printed = fedFronts.map((front, index) => {
    const back = backs[index]
    assert.ok(back)
    assert.equal(front.pages.length, 4)
    assert.equal(back.pages.length, 4)
    return { front: front.pages, back: back.pages }
  })
  const stack = pass === "backs-reversed" ? printed.toReversed() : printed
  const upper = stack.map(({ front, back }) => ({
    front: front.slice(0, 2),
    back: back.slice(0, 2),
  }))
  const lower = stack.map(({ front, back }) => ({
    front: front.slice(2, 4),
    back: back.slice(2, 4),
  }))
  return [...upper, ...lower]
}

for (const { name, binding, signatures, sheetsPerSignature, signatureCount } of [
  {
    name: "odd Signature count with a Signature split between both cut piles",
    binding: "coptic",
    signatures: 3,
    sheetsPerSignature: 3,
    signatureCount: 3,
  },
  {
    name: "even Signature count with the cut-pile boundary between Signatures",
    binding: "coptic",
    signatures: 2,
    sheetsPerSignature: 2,
    signatureCount: 2,
  },
  {
    name: "saddle stitch with one Signature regardless of the configured count",
    binding: "saddle",
    signatures: 5,
    sheetsPerSignature: 3,
    signatureCount: 1,
  },
] as const) {
  test(`cut-and-stack assembles contiguous reading order for ${name}`, () => {
    const sides = createImposition({
      binding,
      signatures,
      sheetsPerSignature,
      cutAndFold: true,
    })
    const foldedSheetsPerSignature = sheetsPerSignature * 2
    const pagesPerSignature = foldedSheetsPerSignature * 4
    const totalPages = signatureCount * pagesPerSignature
    assert.deepEqual(
      sides.flatMap((side) => side.pages).sort((left, right) => left - right),
      Array.from({ length: totalPages }, (_, index) => index + 1),
    )
    for (const pass of ["backs", "backs-reversed"] as const) {
      const foldedSheets = cutAndStack(sides, pass)
      assert.equal(foldedSheets.length, signatureCount * foldedSheetsPerSignature)
      for (let signature = 0; signature < signatureCount; signature += 1) {
        const nested = foldedSheets.slice(
          signature * foldedSheetsPerSignature,
          (signature + 1) * foldedSheetsPerSignature,
        )
        const readingOrder = [
          ...nested.flatMap(({ front, back }) => [front[1], back[0]]),
          ...nested.toReversed().flatMap(({ front, back }) => [back[1], front[0]]),
        ]
        assert.deepEqual(
          readingOrder,
          Array.from(
            { length: pagesPerSignature },
            (_, index) => signature * pagesPerSignature + index + 1,
          ),
          `${pass}, Signature ${signature + 1}`,
        )
      }
    }
  })
}
