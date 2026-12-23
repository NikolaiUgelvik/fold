# Fold

Use Fold to design notebook pages and arrange them on ISO A-series or US paper.

Fold uses Next.js 16 with the App Router, React 19, strict TypeScript,
Tailwind CSS 4, and shadcn/ui with Base UI. The page is static. The editor
loads in the browser to recover the local draft before it saves changes.
The interface follows the system color scheme. Paper and print colors stay the same.

## Run

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

## Check

```sh
npm test
npm run check
npm run typecheck
npm run fallow
npm run build
```

The duplication check compares the code with the groups recorded in
`.fallow-dupes.json` at commit `3026ab0`. New groups fail the check.

Use `npm run preview` to serve the static export from `dist/`.
The Docker build exports the same files. No Next.js server is required.

## Editing a notebook

The Pages rail is the editing target. Click a page, Shift-click a range,
or Ctrl/Cmd-click to toggle individual pages. Type ranges such as `3–16,21–24`,
`all`, `odd`, or `even` in the **Page range** field and press Enter, or use
the **All**, **Odd**, and **Even** chips. For Coptic binding, click a Signature
header to select the pages of that Signature. **Select multiple** shows
checkboxes for touch. Left and Right move one page, Up and Down one row; Shift extends the selection
and Space toggles a page. To go to a page, type its number in the page field of
the preview toolbar and press Enter.

Style, Layout, and page templates act on the same selection. Mixed values display
**Mixed**; changing a field applies only that property, preserving the other
values on each page. Artwork instead targets the current page or every page.
**Edit defaults** changes inherited appearance while preserving
page customizations. Each customized appearance field shows a yellow dot and has its own reset button;
resetting one field does not discard other customizations or content.
**Reset all** at the bottom of the inspector resets all appearance values of the
selected pages in one undo step. Templates and content stay.

Choose **Cross grid (+)** under **Style → Pattern** for plus marks with
independent horizontal/vertical stroke lengths, spacing, thickness, and color.
Title, Index, and Sudoku templates replace the pattern and border, so those
controls are hidden for selections containing these templates.

Choose **Index page (handwriting)** under **Content → Template** for a ready-to-print
index with blank entry and page-number columns, ruled at 9 mm spacing. There are
no text fields to complete; write in the index after printing. Rows fit the page
height and margins, and appear in flat, Physical, and print/PDF previews.
The existing **Index page** template remains available for typed entries.

Choose **Sudoku** under **Content → Template** to generate 1–6 puzzles per
selected page. **Generate puzzles** gives each page different puzzles.
**Copy puzzles** copies the current page's puzzles to the selected pages.
Increasing board count preserves each page's existing puzzles.
Every puzzle has a unique solution and fits within its page's margins.

Difficulty is saved per page: **Easy** uses single-candidate cells, **Medium**
also needs hidden singles, and **Hard** needs techniques beyond singles.
Changing difficulty replaces each selected page's puzzles while retaining its
own board count. Existing saved puzzles remain unchanged until edited.

Choose **Sudoku solutions** under **Content → Template** to add a completed board
you can check your result against. On a page that already holds a Sudoku, it
replaces each puzzle with its own unique solution; on any other page it generates
1–6 fresh completed boards. **Copy solutions from** picks a Sudoku or Sudoku
solutions page and copies its boards to the selection, solving any puzzles.

Import SVG, PNG, JPEG, or WebP images under **Content → Artwork**. Each image is
one placed object; imported SVG paths are not individually editable. Artwork is
independent per page by default. **Move to every page** makes
an image global; editing or deleting that shared image affects every page.
Importing artwork while editing **Notebook defaults** creates shared artwork.
Page-specific images appear in front of shared images, with ordering controls
within each group.

Select an image in the list or flat preview. Drag it to move, drag its corner to
resize, or enter exact position, size, and clockwise rotation. Positions are in
millimetres from the content area's top-left corner, including the gutter.
The entire rotated image stays inside the margins. Smaller paper or tighter
margins automatically fit artwork without changing its stored placement.
Aspect-ratio locking applies to numeric and pointer resizing. Arrow keys move
selected artwork or resize its handle by 1 mm (Shift: 10 mm); Escape cancels a
drag. A completed drag is one undo action.

Artwork appears in page previews, Physical Design Preview, and print/PDF output,
but not separate punch guides. Uploaded assets are stored locally with the
notebook and reused by its placements. Large image collections or many saved
copies can exhaust browser storage; a save warning means you must keep the tab
open to avoid losing unsaved changes.

Use **Page**, **Spread**, or **Physical** in the top bar to inspect the notebook.
**Fit** resets the flat preview zoom. Binding, paper, and punch guides are under
**Notebook setup**: click the notebook summary (for example "A5 Coptic, 64 pages")
in the top bar. Preview paper colors do not paint PDF backgrounds.
On mobile, **Pages / Edit / Setup** switch the lower panel while the preview
stays visible. Drag the handle above the panel, or focus it and use the arrow
keys, to change the **Panel height**.

**Undo / Redo** (Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z, or Ctrl+Y) work across
notebook edits. A bulk change is one action; continuous numeric/text editing
is grouped while the input remains focused.

The named draft recovers automatically in the same browser. **Projects → Save
a copy** creates a named snapshot without overwriting an existing copy.
New/open actions protect changes that are not backed by a saved copy.
Drafts and copies are local only: they are not uploaded or synced, and clearing
browser storage removes them. Storage failures are shown in the header.

## Printing and PDF

Open **Print / PDF** to check paper dimensions, output count, duplex instructions,
and actual sheet previews across all Signatures. **Open print dialog** invokes
the browser; choose a printer or **Save as PDF** there. Use actual size / 100%
and disable browser headers and footers.

For automatic duplex, choose **All sides** and short-edge flipping, except for
**Cut in half, then fold** and full-sheet portrait Japanese stab pages, which
use long-edge flipping.
For manual duplex, print **Fronts only** single-sided, reload the stack without
reordering it, then print the backs. Choose **Backs · reversed order** if the
last front sheet is on top; otherwise choose **Backs · same order**.
Test one sheet to establish your printer's feed orientation.

For Japanese stab binding, stack full sheets in page order before sewing the
four-hole pattern. If two-up printing is enabled, cut each sheet in half first.

Separate punch guides are excluded by default. Append one explicitly to
**All sides**, or print it independently with **Punch guide only**.

### Smaller notebooks from larger sheets

Under **Notebook setup → Paper**, enable **Cut in half, then fold** for Coptic
or saddle-stitch binding. A4 makes A6 pages; A3 makes A5, A5 makes A7, and the
other paper presets also support quarter-sheet pages.

Print double-sided at 100%, flipping on the **long edge**. The layout uses
**cut-and-stack ordering across the whole notebook**, not alternating halves
within each printer sheet:

1. Stack all notebook printer sheets in order, **fronts facing up, printer
   sheet 1 on top**. Keep any separate punch guide out of this stack.
2. Cut the ordered stack across the **dashed horizontal line**.
3. Place the **upper-half pile on top of the lower-half pile**, without turning
   over or reversing either pile.
4. Split the combined stack from the top into Signatures of
   **2 × Printer sheets each** halves.
5. Fold each half along its vertical middle and nest each group in stack order
   (outermost Folded Sheet first), then assemble the Signatures in order.

No interleaving is needed, including with an odd number of Signatures. A printer
sheet can contain halves from different Signatures; Print / PDF shows each
half's Signature and Folded Sheet separately. This changes the layout of newly
printed output, so do not mix sheets from older exports with new ones.

Each full printer sheet produces two Folded Sheets and eight page sides.
**Printer sheets each** determines Signature size: for example, 3 means
6 Folded Sheets and 24 pages per Signature. The optional **Vertical fold line**
can be disabled without removing the cutting line. Finished dimensions use exact
sheet divisions: A4 produces 105 × 148.5 mm pages, slightly taller than nominal
105 × 148 mm A6; no trimming is imposed.

## Trademark notice

Clairefontaine is a trademark of its owner. Fold is an independent project and
is not affiliated with, endorsed by, sponsored by, or otherwise related to
Clairefontaine. The Clairefontaine and Trophée names are used only to identify
color references.

## License

Fold is licensed under the [Apache License 2.0](LICENSE).
