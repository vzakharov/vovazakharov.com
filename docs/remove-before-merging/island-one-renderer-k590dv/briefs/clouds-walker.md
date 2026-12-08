# Brief: the walker — rays that run out of steps beside the heaps

Branch `claude/island-clouds-walker`, package name `clouds-walker`. Read `common.md` beside this file first, then `clouds-near.md` § "How the heaps are built", then `../reports/clouds-near.md` §§ 2, 4b and 6: the cause is measured there and five cheaper cures are ruled out with frames. Do not repeat them.

## The defect

White specks and grain in the bodies of sunlit heaps, and heaps on the horizon that thin out. Poses `strafe:12.00847,0.07859,562.0,18.5,23.5` and `sunward-low:12.00847,0.07859,562.0,270,15`; frames `frames/clouds-near/budget-{strafe,sunward-low}-before.jpg` (under `docs/remove-before-merging/`) show it as it stands on the lead.

The cause, as `clouds-near` measured it: a ray spends its 128 steps (`DECK_STEPS`) in clear air beside heaps, about 3:1 over steps in cloud, and runs out while still part clear, so the fog behind shows through. 65.5% of sunward-low's sky above the horizon and 96.4% of strafe's run out. In air a step is half of `clear`; `scatter` caps `clear` at half a cell of the smallest lattice (1100 m) less 180 m of billows, so an air step is 185 m at most and a ray grazing 30 km of deck needs 160 steps.

## Yours, and not yours

All paths under `src/island/pages/island/ui/real/clouds/`.

- **Yours**: `scatter` and what it returns in `clouds-heaps.wgsl`; the air branch of `marchDeck` in `clouds-march.wgsl` (the step taken where the sample holds no water).
- **`clouds-far`'s, in the same files** (`session_01MZoAKAtLC6TbtN4Xsset5a`, `claude/island-clouds-far`): in `heapsAt` the lines `told`, `lumped` and `lift`; the sheet's water in `deckWater`; and everything `clouds-near.md` lists as the far session's (`clouds-field.wgsl`, `clouds-weather.{wgsl,ts}`, `clouds-show.wgsl`, the start of `marchDeck`). Merge its branch before every shoot that makes a pair, and before every push. If the walker needs the weather to answer a new question (see below), ask that session for it by `send_message` rather than editing its files.
- `clouds-near` is finished and archived; its report is its handover.

## The design, and what the lead adds to it

Report § 6 is the starting design: cross a cell that stands no ball in one step instead of creeping through it at 185 m. Three things it leaves open, which decide whether the walker is safe:

1. **`clear` must stay a true lower bound.** Every earlier bug in this march (heaps with holes, missing faces, sliced bodies) was a step longer than the distance to the nearest ball. Whatever replaces the cap, write down in the docstring what it is a bound on and why it holds, and prove it with paint: an air step that lands in water above a threshold is red. That paint must be empty at every pose below.
2. **Whether a ball stands is read from the weather at the sample, not at the ball** (`cover·lumped` against the ball's own number). So "this cell stands no ball" is only true for the whole cell if the weather cannot rise past the ball's number anywhere in it. `cover` comes from a map that is bilinear over 20 km texels, and a bilinear patch is never higher than its highest corner, so the corners bound it over a cell without knowing its slope. `lumped` (the lumps and the street lanes) needs the same kind of bound; read how it is built before choosing one. If no cheap bound exists for one factor, bound the product with that factor at its maximum (1) and measure what that costs in cells skipped.
3. **The bend.** The heaps are placed in a frame bent by up to `HEAP_BEND` (400 m), which moves a heap no faster than the ray moves; that is why half of `clear` is the exact safe step today. A straight walk over cells in the bent frame is not a straight ray in the world. Either walk in the frame the cells are straight in and bound what the bend can add over one cell, or keep sphere tracing and let `scatter` look one or two cells further along the ray only (a few hashes, not a 4×4×4 block) so that `clear` grows in the direction that matters. Pick by which one you can state the bound for; say which and why.

Also from § 6: today every small ball counts as standing under `ringed`, which reaches 1 across a field, though only balls within a heap's rim ever rise. Bounding small balls by `loose` away from rims (with a margin for `heaps.w` changing over the step) is what makes cells empty inside a heap field, where the specks are. Without it the walker only speeds up empty sky, where rays do not starve.

## How it is measured

Rebuild `clouds-near`'s two paints first (diagnostic builds are never committed, so they are not in the tree): **holes** (red = opacity, green = the ray met cloud, blue = all 128 steps spent short of the span's end) and **spend** (red = steps in cloud, green = steps in clear air inside the layer, blue = jumps across the layer's bounds). Shoot both at strafe and sunward-low on your first commit and check you get 96.4% and 65.5% run-out: that is your baseline.

Done means, at strafe and sunward-low: the run-out share under 5%; the specks gone in the pair; the overshoot paint empty. And the frame's cost on the GPU queue, which the shoot prints, no higher than before at strafe, `low-up:6.54648,-5.24129,400,197.1,35` and `haze700:10.15142,-0.35535,695.1,359.9,19.9`: the march is the frame's heaviest pass, and the walker's reason for existing is fewer steps, not more work per step. State the numbers before and after.

Regression, pairs by eye and by pixel difference: `low-up`, `veil-a:12.01418,0.06117,562.0,18.5,23.5`, `veil-b` (pose in `git log --format=%B -- docs/island/frames/second-run/closing/veil-b.jpg`), `haze700`, `sunward-high:12.01418,0.06117,1416,270,8`, `orbit:8.02614,-5.23094,133462.9,172.3,37.9`. Where rays did not starve before, a heap must not change shape: a silhouette that moved is a bound that broke. Where they did starve (strafe's horizon), heaps will fill in and far rows will thicken; that is the fix, say so in the caption.

## Left open by `clouds-near`, yours only if the walker closes them for free

- Strafe's horizon heaps join into one wall up to x≈1020: unsettled whether that is the field's own spacing or steps merging neighbours. With no ray running out, your after-frame answers it; say which.
- 9–17% of rays in the strip over the horizon still ran out after `clouds-near`'s runaway-step fix. Same budget, same cure.

Not yours: the curtain under near heaps (report § 3), the seam inside sunward-high's near heap, strafe's dark patch (a heap's own shadow).

## The brief ends when

The pair at strafe and sunward-low is on the board with the numbers, the regressions are shot, the final report is at `../reports/clouds-walker.md`, and you have told the lead. If the bound in point 2 or 3 cannot be stated, stop before building, send the lead what you found, and wait: a walker without its bound is the step floor again.
