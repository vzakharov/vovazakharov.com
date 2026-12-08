# The third run, 2026-12-07 to 12-08

Taken off the shelf to work `second-run.md` § "Left" as packages, each an Opus
session with a brief, and shelved again at the lead's own close. Its frames are
under `docs/island/frames/third-run/`; a report's own frames are named in it
under `docs/remove-before-merging/frames/<package>/`, read at c9f75bdf7 (`git
show c9f75bdf7:<path>`). Poses are world 1, `lat,lon,height,heading,look[,hours]`,
unless they lead with another world's number.

## The operator's words, in order

Each from preview slot 2 as the run went:

- "mate, it doesn't seem to be getting better -- like, at all"; then "the black
  thing have gone; the repetitive cloud patterns are still there"; then "it
  started looking better-ish, but on further zoom in, patterns again".
- "the night is too bright", and "the trees grow like mushrooms (as in literally
  they change height) when moving forward".
- After the clouds were carried over between frames: "patterns: still there,
  speed: _much_ better, clouds close up: understandable but weird 'special
  effects'".
- On the dotted lattice in fast flight: "if this can be played around
  creatively, I'd say we can live with that (it only appears when moving very
  fast …), so this could be like an effect of going this fast. if we could add a
  motion blur or smth … to not make it look so discrete, this would work even
  better". And: "a new old one is the patterny waves on the sea".
- "the sky skill looks pattern-y to me, but let's keep it that way for now for a
  later attempt to fix" (skill: still).
- "the night is fine, I'd stop messing with it for now, there's no goal to have
  a pixel-perfect match to the three.js version, just for it to not look like a
  day."
- "let's make ?clouds=4 default."
- "clouds get pixelated when you just stand, maybe because of our optimizations
  applied on top of very slowly-moving objects (we had something similar in the
  cube intro)."
- Of `pins/hillside-dusk-cloud.webp`, their own screenshot: "this one's honestly
  beautiful, let the board pin that, along with the one with the small islands
  and the moon" — the second taken to be `pins/beach-dusk.jpg`
  (`17.98970,21.52376,90.5,77.8,14.9,0.438`), never confirmed.

## What it built

Each with its report under `reports/`:

- **Rivers** (`rivers-3.md`): banks cut alike at every level of detail, so none
  tear at rest or while tiles load; no grey strip; one water at a confluence; a
  bend's arms slid, not kinked; lakes drawn as level water, with no tree
  standing in one.
- **Trees** (`trees-whole.md`, `trees-speed.md`): a tree or a far crown is whole
  or absent, never drawn part-grown, which was the "mushrooms"; crowns no longer
  hang over water. Only the blocks in view are drawn (953 to 813 draws at the
  forest pose). `?trees=all|near|far|none` draws either half alone.
- **The night** (`globe-light.md`): lit where it falls, not where the eye is;
  the fill at three tenths of the sky lamp; surfaces and trees paling toward
  blue-grey; the moon's glitter a sheen. Closed on the operator's word.
- **Clouds near** (`clouds-near.md`): no box clouds or slivers; a heap's clear
  stretch measured over it as well as beside it; sun-side slabs gone; clouds lit
  by the night where they stand.
- **Clouds far** (`clouds-far.md`): clear lanes between far fields; far heaps
  handing over to the deck before they shrink to specks; a part sheet a veil,
  not a disc; the cirrus out of its lattice of dashes; far heaps fading into the
  dusk horizon; a full field bending toward a ceiling, not a carpet.
- **Clouds carried over** (`clouds-temporal.md`): one ray in each 4×4 block is
  marched a frame and the rest carried from earlier frames, a sixteenth of the
  rays. It is the live default; `?clouds=1` marches whole, as every shoot does.
  `pnpm shoot:island` can fly or turn (`--burst`, `--fly`, `--pan`).
- **The sea from the air** (`sea-swell.md`): the swell tile read in patches, and
  the open swell's peak widened, so no ruled rows show from height. The cube's
  beach reads the same swell and did not visibly change.

What a later change must keep, each a frame of this run: `forest-25m.jpg`
(`17.99836,21.53461,25,50,8`), `midnight.jpg`, `sea-from-5500m.jpg`
(`-10.68671,-17.31646,5503.0,258.7,20.1`),
`far-heaps-dusk-before-after.jpg` and `orbit-knee-before-after.jpg` (their right
halves), and the two pins.

## Left, with what each one's tests showed

**Clouds**:

- **The sky's pattern from high up**, parked by the operator: an even speckle of
  like-sized heaps from orbit, and a mottle in the veils
  (`0@-34.14140,-55.19430,127642.3,197.5,30.5,18.353`). `clouds-far.md` § 4 and
  § 5 hold what was ruled out: the crowd of heaps clips at full, and the knee
  only eases it.
- **A lattice at orbit speed when carried over**
  (`orbit-lattice-whole-over-share4.jpg`, whole above, carried below;
  `27.16658,-13.89224,997354.8,96.7,28.1` at 29 km a frame). Not the carry: with
  every carried pixel replaced by the fresh stand-in the lattice stayed (19.9%
  of pixels off by more than 16 against 17.2%), so it is the low march's own
  while the eye moves that fast. Low flight at 230 m a frame is clean. Untried:
  marching whole above an eye speed, at the old frame rate; the motion smear of
  `clouds-temporal.md` § 6, which softens block edges and cannot cure this.
- **Blocky clouds for a standing eye.** The carry places history by the eye's
  move alone, so a drifting deck is shown at up to sixteen frames' ages in one
  block. `clouds-temporal.md` § 5 has the three-line fix, typechecked and
  unproven: its pair needs two 33-frame still bursts at 2.5 minutes a frame.
- **A square cloud**: a small far heap drawn as a box (`band250-dusk.jpg`, x≈315
  y≈215; `17.98970,21.52376,250,77.8,14.9,6`). Seen by the lead at the close,
  untested; `clouds-near.md` § 1 fixed the same shape near the eye.
- A faint grid inside near heaps; the curtain (`clouds-near.md` § 3, a fade
  tried and failed); frame time under the deck, where the cell walker failed
  (`clouds-walker.md`: a bound safe for the bend swallows the clear air; a win
  needs the bend's bound baked per cell). `SHAPE_SPREAD` in `clouds-numbers.ts`
  is that attempt's one survivor, tested and read by no shader.

**Trees**: a far mesh for the tiers past about 794 m, where each tree still
carries some 900 triangles (`trees-speed.md` § "Open levers", with leaf
overdraw, the canopy's `frag_depth` and the shade pass). The operator's four
frame times at `?trees=all|near|far|none` were asked for and never came.

**Sea**: a gust field, the patch size, and timing on a real GPU
(`sea-swell.md` § "Open levers").

**Night**: the land's far coast shows no night dome; the dark square in the
moon's oval and the thin line of air at the dark limb, untested
(`globe-light.md` § "Left").

**Rivers**: the soft pale wedges at a bend (`rivers-3.md` § 5); a cloud bitten
by lakes at orbit and hairlines over clouds, both written up there; whether a
larger river keeps a least visible width from far off, asked of the operator
and unanswered.

**From `second-run.md`, untouched**: the globe's weave and meridian seams, the
high thin layer in ranks, canyons, forest variety.

**`/dry`'s open calls** on the run's diff, none taken: `into` written four
times in the island app; a lake fixture two tests share, wanting an
`index.test-only.ts` on `entities/terrain`; the float64-to-float32 high and low
split written in `river-ribbons.ts`, `lake-sheets.ts` and `rivers-layer.ts`;
`?clouds=`, `?trees=` and `gpu/shared/temporal/settings.ts` each parsing a URL
parameter; `1 / (1 + STAND_IN_PUSH)` spelled in `canopy-layer.ts`,
`land-tiles.ts` and `sea/tile-sea.ts`.

## Ways of working that held

- A package is one Opus session on its own branch with a brief of numbered
  defects, each with a pose, a suspect and a first test; it reports a verdict a
  defect, and the lead merges and reads its frames before the board gets them.
- Shot order within one shoot can move pixels by up to 52 levels at one build:
  a pair is shot in the same order on both sides.
- A frame under the shoot tool marches the clouds whole, so a defect of the
  carry shows only in a burst at a share (`--clouds-share 4 --burst` with
  `--fly` or `--pan`) or on the live page; `--clock` steps the clouds' own
  clock before a still.
- The board keeps at most two cards a feed; the operator cut the run's cards
  from 182 to 27.
