# Relay 1 — clouds-far (island run 3)

## Standing constraints

From the brief (the session's only operator-role message), verbatim in substance:

- Branch `claude/island-clouds-far`, created from `claude/island-one-renderer-k590dv`, pushed only there. Never open a PR, never merge to main. The start-up prompts about `/task`, `/go`, plans and PRs do not apply.
- Files owned, all under `src/island/pages/island/ui/real/clouds/`: `clouds-span.wgsl`, `clouds-field.wgsl`, `clouds-cirrus.wgsl`, `clouds-weather.{wgsl,ts}`, `clouds-show.wgsl`, `clouds-noise.ts`, `clouds-numbers.ts`, `clouds-layer.ts`; in `clouds-march.wgsl` the start of `marchDeck`, the outside-layer block and the fragment entry.
- The near session (session_01MZoAKCbqJKuUQV2XE4RvEU, branch `claude/island-clouds-near`) owns `clouds-heaps.wgsl`, `clouds-deck.wgsl`, `clouds-lit.wgsl`, `clouds-shade.wgsl`, and `clouds-march.wgsl` from `let lumps =` down. Before pushing a change to `clouds-march.wgsl`: `git fetch origin claude/island-clouds-near && git merge FETCH_HEAD`. Message the near session before changing where the height along the ray comes from.
- globe-light (session_01MZoAKCNVP2rjSFWfPbFdxx) owns the sea, the air, the land from orbit and `src/island/shared/frame/shade.wgsl`.
- No file over 400 lines, no `interface`, no lint suppressions, no `as any`. Comments state the code's lasting contract. Every random number is rolled with the hash. Run `pnpm shaders:codegen` after touching a `.wgsl` and commit what it writes. No "load-bearing" or "quietly" in prose. Write English.
- Gates before each report: typecheck, `lint:files`, `format:check`, `lint:fsd`, `check:masd`, `check:cycles`, `masd:clusters`, `check:poison`, `type-overlap`, `knip`, `test`; then `/dry` and `/tend-prose` over the session's own diff.
- A diagnostic build is never committed; its frame may be, named `debug-<what>.jpg`.
- Method: reproduce, paint a diagnostic, then one cause, one change, one before/after pair under `docs/remove-before-merging/frames/clouds-far/`, the commit message giving the `--shot` pose. Then shoot the regression poses, then push. After three paint-tested hypotheses fail on one defect, report it and move on.
- Reporting: each pair, failed attempts included, to the board keeper session_01MZoAKEjv2zhzUXV1EZrwA2 (branch, commit, both paths, pose, caption, verdict fixed/failed/diagnostic). A short note to the lead session_01MZoAKAGwx8MqiL1Mn5Fnxq per defect closed. The final report goes to the lead and to `docs/remove-before-merging/island-one-renderer-k590dv/reports/clouds-far.md`.
- Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01MZoAKAbCJJ8987Hp15cKoj`.

## The conversation

1. **Operator (the brief, condensed; constraints above are lifted verbatim in substance):** fix what the `real` look's clouds (raw WebGPU, `/island`, key 4) draw wrong from far, in order: (1) the houndstooth weave over the globe from 8 000 km; (2) the meridian hairline seams; (3) the 725 km wallpaper; (4) the orbit lattice and heaps all of one size; (5) the high thin layer standing in ranks (cirrus); (6) the sticker patches on the globe. The brief ends when 1–3 are closed with pairs on the board (the weave's pair at 2000 wide) and 4–6 closed or written up.
   - **Agent:** worked items 1–3 through probes, below. Every later turn was woken by hooks, background tasks or messages from other sessions, which are data, not operator turns. The last reply before this park said the camouflage change is written but held unshot until the near session answers about its threshold (verbatim in Last agent turn).

Messages from other sessions that shaped the work (data, not operator turns):

- **Lead:** merge its branch before each shoot (done up to 602996d74). Give every shot its hours or none (`shoot-island` sets the clock only for a shot that names hours; this session's shots name none). After the weave/wallpaper pairs it closed items 1 and 3 as "nothing repeats", and handed over four new items in this order of its preference: (1) **camouflage** — far cloud fields read as a flat two-tone pattern, one blob scale, hard edges, even fill; target is optical depth varying within a patch, edges eroded by finer octaves, weather-scale variation in how much sky has lumps; (2) **specks at 725 km** — white dots salting the wallpaper frame's centre, ending on a hard arc at x≈1750–1950, y≈450–800 (the near field's boundary); (3) **stickers** — the two big white ovals at 725 km and the solid white slabs on the globe; (4) **blocky limb** at 2000 px from the half-size cloud frame (globe-light's pair fc90fd5f, crop x 600–700, y 300–400). It accepted the river pose's lost show clouds (no seed tuning). It also asked for three lint fixes, done in bdc237915.
- **Near session:** keep `noiseOn`'s mip law one function; it was allowed to make the one-token `cloudNight(lift)` edit at `clouds-cirrus.wgsl:53` on its branch. A request to it is pending, see Next step.
- **globe-light:** reported a pale veil over the lit disc at globe15k (suspect: the far deck's mean-share haze) and the blocky limb; it is now taking the hairlines (see State).

## Intent

Cloud fields seen from orbit and from hundreds of kilometres should read like clouds: no repeat, no seams, no stickers, several scales at once, soft ragged rims, large clear and large solid stretches. Ruled out by the lead: tuning a seed to keep the river pose's show clouds.

## Decisions

- **The weave and the wallpaper are one cause, fixed together (35dc98ed5).** The weather's lumps came from a noise tile repeating every 110 km, and from far its repeats stood as a lattice. They are now baked once into the weather map's free channel `layers.w` (`clouds-weather.wgsl`, `LUMP_WAVES`, about 60 km a wave), read in `clouds-field.wgsl` and faded to 0.5 once the footprint passes the map's 20 km texel. Beat: filtering the stretched noise by its stretched texel (1456ea38e), which kept the weave, only finer, and was reverted in a9f4a023a.
- **The hairlines are not cloud-side.** They are scene geometry along two meridians winning the frame's depth test over the clouds, which the show pass writes at the clouds' front. The suspect is the terrain quadtree's tile borders or skirts (on the cube face centred on longitude 0, tile columns are meridians), which belong to globe-light. globe-light says skirts hang down, never up, so a wrong depth at range is the likelier cause.
- **Camouflage, planned:** the lump passes two thresholds in a row, mine `smoothstep(0.3, 0.7, layers.w)` in `clouds-field.wgsl` and the near session's `smoothstep(0.4, 0.6, lump)` in `heapsAt`'s `lumped`, together cutting from off to on across the middle 5% of the noise. The plan: two baked octaves (`LUMP_WAVES = vec2f(100, 37)`: 60 km lumps, about 170 km gatherings); the rim frayed by the `.a` billows of the `bend` and `kink` reads the field already makes (they tile, but too slightly to show); one soft ramp `smoothstep(0.2, 0.8, …)`; and the near session reading the lump linearly. On the globe from 8 000 km the lumps are at their middle (footprint over 20 km), so the two-tone pattern there comes from the weather's `amount` field, not the lumps: a separate cause still to paint.
- **Terms.** "Weave": the houndstooth over the globe at 8 000 km. "Wallpaper": the repeat at 725 km. "Hairlines": the two meridian lines at globe8k (x≈886 and 1100 at 2000x1308). "Stickers": flat white patches. "Camouflage": the lead's name for the two-tone after-look.

## Errors and dead ends

- **Hairline hypotheses tested by paint, all on the globe8k pose:**
  - The far shade square's edge: dropping it changed about 1 400 pixels of sea shading and left the lines column for column (debug-nofar.jpg, 77cff6b5d).
  - A world grid overlay: neither the 1 100 km noise tile planes nor the shade square fits; the left line sits 8–18 px off both.
  - Turned and moved shots: the lines turn with the globe and move exactly as far as the clouds (−57 px), so they are fixed to the world.
  - Raw weather map painted as the deck: the lines persist, so they are drawn after the march.
  - Clouds' depth 10% nearer: gone (debug-nearer.jpg, 751ae4b22).
  - Clouds' depth 5 km nearer: they stay, right one unchanged, left one fainter. The occluder writes a depth more than 5 km in front of the deck's front.
- **The stretch-aware mip filter (1456ea38e)** kept the weave; reverted, its pair sent to the board as failed.
- **Tooling traps:**
  - `pnpm shaders:codegen` exits 1 when it rewrites a module: run it with `;`, never `&&`. Verify the probe reached the bundle by grepping `sites/vova/out/_next/static/chunks/*.js`.
  - Pass `timeout: 7200000` to a background shoot: the 30 min default killed a 7-shot run.
  - `sed -i 's/40\.0/4.0/g'` on a probe also hit the march's own `40.0` step lengths. Probes are applied by an exact-string Python replace.
  - The Stop hook asks to commit whenever a probe is applied: never commit a probe. Each background probe command ends with `git checkout -- src/`.

## State

- **Branch:** `claude/island-clouds-far`. **Last pushed commit:** 751ae4b22; this park's commit follows it.
- **Merged:** the lead's 602996d74, which includes clouds-near.
- **Closed, pairs on the board:** items 1 (weave) and 3 (wallpaper): weave-before/after.jpg and wallpaper-before/after.jpg in 42270867e, shot on the merged base. The lead acknowledged both as closed.
- **Diagnostics on the board:** debug-lumpmid, debug-nodeck, debug-reread, weave-mip-before/after (failed), debug-nofar, debug-nearer.
- **Item 2, the hairlines:** traced to scene geometry, handed to globe-light. It will shoot globe8k with no terrain skirts (`tileIndices` in `src/island/entities/terrain/tile/model/tile-indices.ts` iterating an empty loop) and send the frame. It has the 5 km number.
- **Camouflage change:** written but not built or shot. Saved as `docs/remove-before-merging/island-clouds-far/camouflage-unshot.patch` (`clouds-weather.wgsl` and `clouds-field.wgsl`); `src/` is clean. Apply with `git apply`, then `pnpm shaders:codegen`.
- **Pending answer from the near session:** can heaps read the lump linearly, `lumped = (0.3 + 1.45 * lump) * lanes`, or may this session make that one-token edit on its branch?
- **Still open:**
  - Lead's items: camouflage, specks and the near-field arc, stickers, the blocky limb in `clouds-show.wgsl`.
  - Brief's items 4 (orbit lattice, one heap size) and 5 (cirrus ranks).
  - globe-light's veil.
  - Regression check of the orbit and haze700 pairs.
  - Gates, `/dry` and `/tend-prose` over the diff.
  - The final report at `docs/remove-before-merging/island-one-renderer-k590dv/reports/clouds-far.md`, sent to the lead.
- **Nothing running.** The keepalive is stopped; no PR, no subscription.
- **Estimate (this session, revised to the work done here):** 11 h senior graphics-programmer — "Probe-by-probe debugging of a far cloud march on a software rasterizer: noise filtering against a tiled lump field, then tracing meridian hairlines through shade map, weather map and depth test to scene geometry." — and 2 h senior technical-artist — "Moving the weather's lumps into the baked map and judging the result against the look of real cloud fields from orbit." Remainder: the camouflage, specks, stickers, limb, orbit lattice, cirrus and veil items, roughly 5 h graphics-programmer and 4 h technical-artist, for the successor to set.

### Watches

(none)

## Pointers

- **This session:** https://claude.ai/code/session_01MZoAKAbCJJ8987Hp15cKoj
- **Shoot command:**
  ```
  pnpm shoot:island --world 1 --backend webgpu --look real --size 2000x1308 --out <dir> --shot name:lat,lon,h,heading,look
  ```
  It builds first (about 10 min), then takes about 5 min per shot.
- **Poses:**
  - globe8k: `8.02614,-5.23094,8000000,0,0`
  - globe15k: `8.02614,-5.23094,15000000,0,0`
  - orbit: `8.02614,-5.23094,133462.9,172.3,37.9`
  - wallpaper: `11.97849,8.60400,724811.6,17.1,14.9`
  - low-up: `6.54648,-5.24129,400,197.1,35`
  - haze700: `10.15142,-0.35535,695.1,359.9,19.9`
  - river: `-1.18493,6.13635,1063.1,76.4,17.2`
  - rings: `11.83559,0.00000,33468.0,18.5,29.0`
  - veil-b: `12.01418,0.06117,562.0,18.5,23.5`
- **Local frames:** `tmp/cf/b3/` (the before set on the merged base) and `tmp/cf/a3/` (the after set) are gitignored and gone with the container. Reshoot from the branch where needed.
- **Code:**
  - `clouds-field.wgsl`'s `weatherAt` makes `Weather.lump` and the warp; `bend` and `kink` are sampled there.
  - `clouds-heaps.wgsl` lines about 155–200 (near's): `lumped`, `crowdMean`, `share`, and the far path's early return when `told` is 0.
  - `clouds-deck.wgsl`'s `deckWater` (near's): the far deck's water from `heaps.share`.
  - `clouds-show.wgsl` writes the clouds' depth.
  - `clouds-bake.wgsl`: the noise channels; `.a` is folded billows at 16 cells.

## Next step

Wait for the near session's answer on the lump threshold and for globe-light's no-skirt frame.

- **When near answers,** apply `docs/remove-before-merging/island-clouds-far/camouflage-unshot.patch`, plus the heaps edit if it is to be made here.
- **Then** run `pnpm shaders:codegen`, shoot the wallpaper before/after pair at 2000x1308 from the merged base, and judge whether the rims read as frayed and the density varies.
- **After that,** the two-tone pattern on the globe from 8 000 km is the `amount` field's: paint it as its own cause.
- **Then** take the lead's specks/arc, the stickers and the limb, in that order.

## Last agent turn

(appended by `scripts/relay-last-reply.py`)

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
While the near session answers, I'm preparing my side. First, what the shape noise's free channel holds:

My side is written:
- In the bake, the lump is two octaves: 60 km lumps plus wider gatherings.
- In the field, the bends' billows fray the rim, then a single soft ramp from 0.2 to 0.8 shapes it.

Before building and shooting the pair, I'm waiting for the near session's answer on its threshold. With that threshold still in place, the rims would stay cut.

The uncommitted changes in `clouds-weather.wgsl` and `clouds-field.wgsl` are the camouflage fix. It hasn't been built or shot yet. I'm holding it until the near session answers about its threshold. Then it goes in as one commit, with its before/after pair. Pushing it untested would put a change on the branch with no pair to show whether it works.
```
