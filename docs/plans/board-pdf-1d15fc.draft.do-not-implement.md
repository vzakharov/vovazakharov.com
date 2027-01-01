> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source while this file is named `*.draft.do-not-implement.md` — prep and spikes go in `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md` and delete this banner (quoting the go-ahead in the commit) *before* touching code.

# `/cube/board` as a React page

Vova approved the approach ("yes, let's do it"): a normal static route in place
of a page slipped into the finished export.

## What is hard

- **The board opens on Fit, where everything is on screen**, so drawing only
  what is on screen saves nothing at the one moment that matters: 230 pictures,
  602 MB decoded. Each picture is therefore served in a ladder of widths, 80,
  160, 320, 640 and its own, and drawn from the smallest that covers its pixels
  on screen. What is decoded is then bounded by the screen, at any zoom.
- **A card that is not drawn has no height**, its height being its text's. Once,
  before anything is drawn, every card is laid out unseen with a box of the
  right proportions for each picture, its size is read, and the boxes are
  dropped. Lines, Fit, Find and the culling read those sizes, never the DOM.
- **A pan or a zoom moves one transform.** React hears of the camera only when
  the view leaves the area drawn around it or the zoom crosses a doubling.

## Where things go

- `src/board/shared/lib/{camera,lift}.ts` — out of `pages/board`, unchanged.
- `src/board/features/drawing` — how an item is seen: `hand`, `links`, `find`,
  and the paper's stylesheet as partials.
- `src/board/features/sheet` — the PDF's sheet, out of `pages/board`.
- `src/board/features/filing` — reading and writing a board's YAML, out of
  `scripts/lib`, since a page reads it at build time now.
- `src/board/widgets/viewer` — the React board: any board's items and pictures
  in, pan, zoom, Fit, New and Find. Read-only.
- `src/cube-board/pages/board` — the cube board's page, metadata and pictures'
  route, mounted under `sites/vova/app/(game)/cube/board/`.
- `src/board/pages/board` — the live artifact's page, left for the island board.

Gone: `pnpm board:host`, `board host`, their steps in `deploy.yml` and
`preview.yml`, and vet's check of them, `next build` covering the page. The
gate's rule that a board change publishes vova stays.

`pnpm board pdf` prints a board that has a page from that page, on a dev server,
with everything drawn at full size; the island board from its built one.

## The island board, either way

- **Retired too**: `pages/board`, `app/styles`, `board build`, `sync`,
  `snapshot` and `copies` are deleted whole, and the island's page, if wanted,
  is `cube-board/pages/board` with another path in it.
- **Kept**: the two share everything but the DOM drawing and the controls.

## Steps

1. Move the shared modules down; the artifact's page still builds.
2. The viewer, the cube's page, the pictures' route.
3. `board pdf` from the page; drop the host steps; rules and docs.
4. Compare with the old page at the same places and zooms, desktop and phone;
   measure what is decoded.
5. Publish to preview slot 2, ask Vova to open it on the iPhone.

`talk-near.webp` waits for `main`: neither it nor `pnpm talk:cube` is on this
branch yet, and `main` waits for the lead's word.

## DRY notes

- **Shared**: item schema, camera maths, hand-drawn strokes, link runs, search,
  the sheet layout, the board's files, and the stylesheet of cards and lines.
- **Duplicated, on purpose**: the markup of a card and a line, once as DOM calls
  for the artifact and once as React, and the pan and pinch handlers. The old
  ones are tangled with editing, and folding them together would rewrite code
  whose retirement is being asked about.
