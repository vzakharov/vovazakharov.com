# The island on the cube's renderer

The lead's memory for a `/carte-blanche` run. Written for the lead and whoever
wakes after a compaction; no approval gate runs on it.

## The operator's standing rules

The task, verbatim:

> так, ну давай дальше украшать наш остров
>
> помимо тех вещей которые на доске с прошлого раза, мне ещё хочется понять две
> конкретно: 1- в стартовой сцене cube-а у нас всё -- и вода, и песок, и даже
> небо в каком-то смысле -- выглядит более реалистично чем здесь. мы используем
> какие-то разные методики для рендеринга? в идеале я хочу, конечно, всё свести
> к единому. 2- мы начали остров с three.js, потом перешли на "чистый" вариант
> (или нет?); а cube никогда и не делали на three.js. Мне хочется понять вообще
> разницу двух подходов. Есть, например, такое, что three.js будет работать
> быстрее, потому что там всякие оптимизации-шмоптимизации, или может будет
> выдавать лучшее качество, потому что там уже учтено всё то, что нам приходится
> придумывать с нуля? итд итп
>
> то есть в общем, итог этого карт-бланша -- и украсить, и оптимизировать, и
> свести воедино то, что сводится

Standing from earlier runs (`.claude/skills/carte-blanche/SKILL.md` § "What
stands without being said"): never merge to `main`, a preview slot is enough; no
outside services; a remark is not an order; MASD, the linters and the 400-line
cap are not negotiable; every wave ends merged, wired and on the preview.

From the island board, said by the operator in earlier runs and still standing:

- The target is "M2 Pro at 60 fps with no drowsy, not the phone; WebGL2 may go
  later".
- The cube's island will later be part of a seeded world, "so the two apps move
  toward one technology": a new thing is a pure WGSL function of place, clock
  and parameters, in an app both inherit.
- Board threads are never closed by the agent; a Russian comment is answered in
  Russian; cards are English.

## The batch of questions

Asked once, in the first reply; each default is what the run acts on.

1. The island leaves three.js for the cube's pipeline, three.js is removed at
   the end and the WebGL2 fallback goes with it. Default: yes.
2. The cube's beach is the reference for the island at 2 m. The cube's own
   frames stay the same to the eye while its code moves into shared apps, judged
   on before/after frames, pixel identity not promised. Default: yes.
3. Temporal accumulation (render below full size, resolve over frames) is
   allowed on the island as a quality rung, under the "60 fps, no drowsy"
   target. Default: yes — full size where it holds 60 fps, render scale plus
   temporal resolve where it does not.
4. The new renderer becomes the default once it looks better and holds 60 fps on
   the M2 Pro; the old looks stay reachable until three.js is removed. Default:
   yes.
5. The cube's beach as an actual place on the planet. Default: later — this run
   makes it the same code, not the same place.

Answers, verbatim, each under the line of the lead's first reply it quotes:

> > Скорость. Оптимизации three.js рассчитаны на сцены из тысяч объектов.
>
> а когда будут тысячи деревьев?
>
> > Готовые вещи three.js (материалы, тени, пост-обработка) остров не использует
>
> ну а если они появятся? уж материалы и тени точно появятся
>
> > Можно ли на острове рендерить ниже полного размера и досчитывать по соседним
> > кадрам, как «сонный глаз»?
>
> можно на пробу, да, но без "сонного". вроде в "сонном" мы специально какую-то
> фишку (которую использовали в horizon zero dawn) отключали, т.к. там
> "сонность" ложилась в тему.
>
> > Остров уходит с three.js, в конце three.js удаляется, и вместе с ним
> > пропадает запасной WebGL2.
>
> запасной webgl2 меня не беспокоит, а вот необходимость (не) изобретать
> велосипед -- ¯\\\_(ツ)\_/¯ . Но не хочу чтобы ты прочитал мои слова как "Нет,
> ни за что, оставляем three.js"
>
> по остальным вопросам не возражаю

What the lead takes from it:

- Questions 2, 4 and 5 stand at their defaults.
- Question 3: the temporal rung is a trial, and it is the resolve with its
  drowsiness at 0 — history held to the fresh neighbourhood, as a temporal
  antialiaser holds it (`drowsy-resolve.wgsl` already takes that as a parameter)
  — never the trailing the cube's eye has.
- Question 1 is not a yes yet. Shadows and materials are coming, and the
  operator does not want wheels reinvented. three.js is removed only when `real`
  has both at least as good as three.js would have given; until then it stays
  beside the new renderer, and the layer seam leaves room for a sun-depth pass
  from the start.

## Steering, verbatim

2026-12-02, after the first wave started:

> про three.js итп -- ок; а, technology aside, какие планы именно по
> "украшательству" на это заход? что станет лучше, чем в прошлый раз?
>
> от себя, без определённого порядка и НЕ в смысле "вот это делай": 1- деревья
> пока реально уродливые и на деревья не похожи, для "фотореалистичной" игры
> это, конечно, не дело (такие деревья как есть возможно как раз бы в "low-fi"
> вариант, который по умолчанию); но не знаю насколько хочется именно это
> украшать первым делом. 2- трипофобные облака -- добавить и правдоподобности, и
> разнообразия (и, возможно, даже настоящих дождей?) 3- возможно, увидеть
> климатические пояса, хотя наверное в масштабе мира №1 там их негде поместить
> (зато можно в масштабе мира №0 -- земли) 4- что-то другое, что сам предложишь
>
> а ещё, какая-то сессия должна вести борду

What the lead takes from it: the three.js question is settled as the plan has
it. The remarks are remarks; the board keeper is an order. § "What gets
prettier" below is the answer.

2026-12-02, with the board published:

> let's have a new session update from muthur, then merge into main, and all
> existing subsessions rebase onto it -- it has a new "revive" skill which I
> think might be needed because we'll run out of the 5-hour limit soon. Also
> switching to English to save on tokens

What the lead takes from it: a session of its own runs `/update-muthur claimed`
and, on these words, lands its PR on `main` — the one merge to `main` this run
has leave for, and it carries no island work. When it reports merged, the lead
merges `origin/main` into its branch and tells every child to do the same on its
own (a merge, never a rebase of pushed history). The lead answers in English
from here on.

And a minute later:

> ask the sessions to pause while we're at it. the muthur session can go with
> opus

The sync runs in `session_01WLCYzyZjRkVPXxZLdt5R6E` (Opus, off `main`, lock
`muthur-sync-lock-f7dff8e2b049`) and reports to the lead when its PR opens and
when it merges. Every child was told at 20:10Z to push its nearest passing
state, report its head and its next step, and end its turn; none resumes until
the lead says `main` has the sync. The sync's PR is
vzakharov/vovazakharov.com#298.

A `send_message` at priority `next` did not stop a session in a long turn: the
operator paused each by hand. To stop a child, `interrupt_session` first, then
the message.

The sync landed on `main` as fd5a1233 at 20:37Z; the lead merged it (395b2350)
and told every child to merge `origin/main` and resume. It brings `/revive`: a
session whose cache went cold is rebuilt, in the same container, by the operator
typing `/clear` then `/revive` there. `claude/island-nature-outdoors` had never
been pushed when it paused: its pushes need the operator's word in its session.

Where each stopped (20:22Z), which is where each resumed from:

- **`claude/island-gpu-kit`** — 55e5aa07, WIP; typecheck and eslint pass, the
  other gates and the frame diff against `tmp/kit-before` have not run. In
  `gpu`: HDR and depth targets, `cover`, mips, bloom, pass timer, camera math
  (`@/gpu/shared/{frame,bloom,view}`), and the temporal resolve as
  `createTemporalResolve<D>(device, { unitMetres, skyMetres, consoleName })` in
  `src/gpu/shared/temporal`, no longer reading the cube's `SIGHT`. Next: the
  history weight as a parameter of that API, the cube passing its own; gates;
  re-shoot and diff.
- **`claude/island-nature-outdoors`** — no pause report; was mid-way through the
  sea-state move, fixing imports. Read the branch for its head.
- **`claude/island-real-renderer`** — 9f701b02, WIP, type-checks; `type-overlap`
  and `knip` not green. First tiles are on screen in `real`
  (`docs/remove-before-merging/frames/real-renderer/first-tile-10km.jpg`: lit
  land by height stops, flat sea, no sky). Next: the shared base types, then the
  plain look's full land colour in WGSL; both seam additions (several passes per
  layer, per-tile buffers) received and not built. It needs the kit's API above
  forwarded to it.
- **`claude/island-air-tables`** — ddffacca, clean, type-checks; 55 frames under
  `docs/remove-before-merging/frames/air-tables/`. Next: `/dry`, `/tend-prose`,
  the final report with its agreement against the cube's sky.
- **`claude/island-climate`** — 24af2974, WIP, type-checks; model, map script
  and first Earth maps, which came out too dry. Next: widen the tropical rain
  belt, sinking air west of heavy tropical rain, redraw, tests, gates.
- **`claude/island-board`** — idle and pushed. Next: merge the lead's branch
  (baseline cards at c8f7da56), add the air dome and the first-tile frame,
  publish.
- **Trees** have not started; their trigger (first tile on screen) has fired.

The account's limit stopped every session at 21:10Z. The operator revived each
with `/clear` and `/revive` around 22:55Z and gave each its word to go on; the
lead's own picture of the run is
`docs/remove-before-merging/island-one-renderer-k590dv/revive.md`. Since then:

- **`claude/island-nature-outdoors`** — on GitHub, b9ae9bf8, `main` merged in.
  Step 1 (air, sky, clouds in `src/nature/shared/{air,sky,outdoors,world}`,
  bf6bf66a and 7d90e37f) shot six frames pixel-identical to the reference. Step
  2 (sea state and wave field in `src/nature/shared/sea`, 55fe6846) is WIP with
  green gates and no frames yet. Next: step 2's frames, sand, the water's look.
- **`claude/island-climate`** — 609f17e6: the rain belt and monsoon fixes, and
  ten before/after map pairs under `docs/remove-before-merging/frames/climate/`.
  The lead looked at Earth's biome and rain maps at 23:20Z and they do not pass
  yet: hill rain speckles every desert and forest, and the subtropical deserts
  (Australia, the Sahara) are half green. Told to make both fixes — hill rain
  smoothed to the scale of ranges, the deserts dried directly — re-shoot the
  after set, then gates and report.
- **`claude/island-real-renderer`** — cleared and revived under its old session
  id, so `/revive` saw no predecessor; the lead committed its brief and their
  whole exchange as
  `docs/remove-before-merging/island-one-renderer-k590dv/brief-real-renderer.md`
  and told it to dump its own transcript by id. At 23:15Z it was on the land
  colour in WGSL (a shader compile error).
- **`claude/island-gpu-kit`** — at 23:07Z waiting on its re-shoot of the cube
  against `tmp/kit-before`; then `scalarWgsl` moves out of the shader barrel
  (the `node:vm` import the air tables reported), gates, `/dry`, `/tend-prose`,
  report.
- **`claude/island-gpu-kit`** (612327b5) and **`claude/island-air-tables`**
  (6ae1449e) resumed from the steps listed above.

At the 23:30Z check-in:

- **`claude/island-real-renderer`** — 29877bee: the land in `real` takes the
  plain look's full colour in WGSL. Both seam additions (several passes per
  layer, per-tile buffers) are written and type-check in its container, not yet
  pushed; it shoots to confirm nothing moved, then reports. Trees start on that
  report, branched from its head.
- **`claude/island-nature-outdoors`** — 8b9d52a4: the sand is in `nature`. Left:
  the water's look, frames, report.
- **`claude/island-gpu-kit`** — still c0874d3b, waiting on its re-shoot of the
  cube since 23:07Z; the lead asked it to look at the shoot.
- **`claude/island-climate`** — on the two fixes (hill rain, deserts).
- **`claude/island-board`** — 7e5e9076, version 7: the first-tile frame as
  three.js before / `real` after, and, on the operator's comment, the beauty
  zones as a 2×2 with rows inside. Merged into the lead branch at da5ec560
  (version 6); version 7 is to merge.

2026-12-02, 23:05Z, on the board, passed on by the board keeper:

> it's a good idea to make both 'before' and 'after' shots for all pics we're
> going to put on the board

What the lead takes from it: a standing rule. Every frame sent to the board
travels as a pair from one camera pose — the three.js look (or the cube before a
move) and the new one — and a member's report gives the command that reproduces
the pose. The first case, also the operator's: a three.js twin, in `plain` and
`fine`, of the renderer's first-tile frame (the inlet from 10 km), shot from a
tree without the renderer's changes; the lead's tree shoots it into
`docs/remove-before-merging/frames/baseline/`. The keeper lays that zone's four
newest frames as a 2×2.

2026-12-02, 23:38Z and 23:41Z, to the lead:

> I wonder if we would succeed doing something rivers-wise in the remaining 23
> minutes before the weekly limit resets

> to be clear, I don't mean matching the rivers with Earth's actual ones, just
> some model to procedurally & deterministically generate them across worlds
> (including world #1)

What the lead takes from it: a ninth item for § "What gets prettier", started at
once as a pure model judged on maps, the way the climate was cut, because the
renderer it would be drawn by is mid-build. The session pushes a first crude map
before anything else. Carving valleys into the land and drawing the water are
the package after it.

## What gets prettier

In the order it reaches the page; each line is one package on the new renderer
unless it says otherwise.

1. **Light.** An HDR frame through the cube's lens and bloom, and air from the
   tables: glare off sand and water, a sunset that reddens, twilight, a blue
   limb from orbit, far ridges fading into haze.
2. **Sea.** The cube's FFT sea on the planet, which ends the 256 m repeat and
   the moire the operator named, with depth colour over shallows, foam at the
   shore and glitter seen from orbit.
3. **Shore.** The cube's sand, its wet edge and its swash: the island's beach at
   2 m is the cube's opening scene.
4. **Shadows.** Relief from the height field, a near cascade for trees, and
   cloud shadows drifting over land and sea.
5. **Trees.** New ones for `real`: a rolled branching skeleton with leaf
   clusters near the eye, impostors the GPU bakes at run time further out, and a
   canopy with depth of its own from 300 m up. The low-poly trees stay in
   `plain`, as the operator suggested.
6. **Clouds.** The cube's quarter-size march, generalised: kinds by weather
   (cumulus fields, stratus decks, cirrus, towers with anvils), erosion at
   several scales so no regular pits show, fronts and spirals from orbit. Rain
   as shafts under the towers seen from afar; rain at the eye is a stretch.
7. **Climate.** Land coloured and wooded by belt — ice, tundra, taiga,
   temperate, steppe, desert, savanna, rainforest — from latitude, height and
   moisture, so that world #0 reads as Earth from orbit; world #1 gets what its
   span of latitude gives. The model is pure and starts now, beside wave 1.
8. **The lead's own**: one wind field that moves swell, clouds and crowns alike;
   grass and rock detail within 30 m of the eye.
9. **Rivers.** A drainage network rolled from each world's seed: rivers that run
   downhill to the sea or into lakes, tributaries, width by discharge. First as
   a model on maps; then valleys carved into the land and water in them.

## What was found

- `/island` is three.js throughout: `three/webgpu` with a WebGL2 fallback, some
  5,450 lines of TSL under `src/island/pages/island/ui/` against 635 lines of
  WGSL, the sea's four functions, which it shares with the cube through
  `wgslFn`. 8-bit sRGB target, no tone mapping, no bloom, no shadows. The
  default look is `plain`.
- `/cube` is raw WebGPU and WGSL: an HDR `rgba16float` target, reverse-Z depth,
  bloom, a filmic lens, an FFT ocean (four cascades) with physical water optics,
  a fitted atmosphere, clouds marched at quarter size, sand with grains and
  ripples, and a temporal resolve ("drowsy eye").
- The island's cost is per-pixel shader arithmetic — 64 plane waves and noise
  per sea pixel, an analytic atmosphere per fragment, a full-size cloud march —
  which three.js neither causes nor cures. Measured on the M2 Pro at the dune
  place, 22 m, facing the sea: plain 13 ms, swift 159 ms, fine 203 ms.
- The container's newest Chromium (158) destroys a WebGPU device at the first
  canvas present; Chromium 151 (`chromium_headless_shell-1234`) works with the
  repo's flags. Every island frame shot in a container before this run was
  WebGL2, where the rippled sea is not drawn at all.

## Decisions

- **The island moves onto the cube's stack; nothing more is decorated in TSL.**
  The operator wants one technology, the cube's is the one that looks real, and
  FFT textures, lookup-table air and quarter-size clouds are both prettier and
  cheaper per pixel than what the island computes. Anything added to the TSL
  renderer would be written twice. Beaten: staying in three.js and pulling the
  cube's WGSL through `wgslFn` and three's post-processing — one shader source
  but still two frame pipelines and two scene codes, and no control over passes.
- **The new renderer is built beside the old one** as a fourth look, `real`,
  until it beats `fine`; three.js is removed only then. The page stays worth
  looking at whenever the run is cut.
- **Shared code goes down, not sideways.** `island` and `cube` are siblings
  under `nature`, `gpu`, `scene`, `dice`. The frame pipeline (HDR target, mips,
  bloom, lens, pass timer, temporal resolve) goes to `gpu`; outdoors (air and
  sky, sea state and water, sand, clouds) goes to `nature`.
- **Extraction first as a pure move, the cube's frames unchanged; generalising
  to a planet second**, by the package that owns each piece. A move that also
  changes behaviour cannot be judged on frames.
- **The air becomes lookup tables computed on the GPU** (transmittance, multiple
  scattering, sky view, aerial perspective) for any sun height and any altitude;
  the cube's fit holds one sun at 9°, and the island's analytic air is the
  per-fragment cost. Both apps take the tables.
- **Order of layers on the new renderer**: land tiles, then the beach at 2 m
  (sea, sand, sky — the cube's opening scene on the planet), then air at every
  height, trees, clouds, then the board's open items in WGSL.
- **Headless WebGPU picks its browser by probing** for a build whose device
  survives a canvas present, instead of taking the newest.

## The team

| Package                                 | Model  | Session / agent                    | Branch                          | State     |
| --------------------------------------- | ------ | ---------------------------------- | ------------------------------- | --------- |
| WebGPU browser pick                     | Opus   | subagent in the lead's tree        | —                               | merged    |
| Frame kit: `pages/cube` → `gpu`         | Opus   | `session_01WLCYzxre8n9X1ndG7AzorK` | `claude/island-gpu-kit`         | merged    |
| Rivers as a pure model                  | Fable  | `session_01WLCZ111UWP7u4hHozNxAKA` | `claude/island-rivers`          | in flight |
| Outdoors: `widgets/outdoors` → `nature` | Fable  | `session_01WLCYzzo3PhgtskHu2t8cTJ` | `claude/island-nature-outdoors` | in flight |
| Raw-WebGPU renderer, look `real`        | Fable  | `session_01WLCYzyBC6X23XW5L3Ne5hb` | `claude/island-real-renderer`   | in flight |
| Air as GPU lookup tables                | Fable  | `session_01WLCYzyf6PejuFueosEusUb` | `claude/island-air-tables`      | merged    |
| Climate belts as a pure model           | Opus   | `session_01WLCYzyMuGtHLdewk2L953X` | `claude/island-climate`         | in flight |
| The island board, kept for the run      | Sonnet | `session_01WLCYzzFLf4BcBczVqozUz7` | `claude/island-board`           | standing  |

Each child's brief is its session's first message. The briefs' lasting
decisions: the two extractions are pure moves judged on before/after cube frames
against a measured noise floor; the renderer presents through a minimal blit
until the kit lands and draws flat placeholders for sea and sky; the air tables
follow Hillaire 2020, keep the cube's radiance convention, and are checked
against the cube's fitted sky at a 9° sun; the air unit will fail `check:masd`
as insignificant until wave 2 consumes it.

The board is published at https://claude.ai/artifact/QFpMrJiGMFhjx8PQUHy834 by
the board keeper, which alone edits `src/island-board/**` on
`claude/island-board` for the run; the lead sends it "add this" and merges its
branch.

## For every team member

You are one of several sessions building this in parallel; the lead session
(`session_01WLCYzx9AHgVwSKJhKGdUch`) cut the packages and merges them. This file
is the lead's: read it, never edit it.

- **Write English**, in your session and in everything you commit. A question a
  person puts to you in another language is answered in that language.
- **Your branch is yours alone.** Commit and push every step that passes. Never
  open a pull request, never merge into `main`, never push to another branch.
  The session's own start-up prompts about plans, `/task`, `/go` and PRs do not
  apply to you: you were routed by your brief.
- **Stay inside the files your brief names as yours.** What you need changed
  outside them goes into your report, not into your diff, except the import
  lines a move forces on a consumer.
- **The rules a reviewer would hold you to**: `CLAUDE.md`,
  `.claude/rules/masd.md` (apps import only their own lower layers and their
  ancestors', through a slice's `index.ts`; `island` and `cube` never import
  each other), `src/cube/CLAUDE.md` for anything the cube draws. No file over
  400 lines; no `interface`; no lint-suppression comment of any kind; no
  `as any`; comments state the code's lasting contract, never the change that
  produced it; every random number is rolled (`@/dice/shared/roll`, in WGSL
  `@/gpu/shared/shader/hash.wgsl`), never `Math.random` or a hand-made hash.
  `Read` a file in a directory before creating one there: that is what loads the
  directory's own conventions.
- **WGSL is compiled into `*.shader.generated.ts`** by `pnpm shaders:codegen`;
  run it after touching a `.wgsl` and commit what it writes.
- **Gates before you report**, all green: `pnpm typecheck`,
  `pnpm lint:files <the files you touched>`, `pnpm format:check`,
  `pnpm lint:fsd`, `pnpm check:masd`, `pnpm check:cycles`, `pnpm masd:clusters`,
  `pnpm check:poison`, `pnpm type-overlap`, `pnpm knip`, `pnpm test`. A checker
  verdict you think is wrong goes into your report; it is not worked around.
  Then `/dry` and `/tend-prose` over your own diff, committing what they change.
- **Look at what you draw.**
  `pnpm outside:cube --eyes wake-sea,wake-cube,ladder-foot,doorway-out` shoots
  the cube's opening beach into `tmp/cube-outside/`;
  `pnpm shoot:island --world 1 --backend webgpu --look <look> --size 1280x800 --shot name:lat,lon,height[,headingDeg[,lookDeg[,hours]]]`
  shoots the island (the inlet's beach is `19.968,4.751`). Frames render on a
  software rasterizer: a frame takes one to several minutes, and two shoots at
  once starve each other. If a WebGPU launch fails with "Instance dropped" or "A
  valid external Instance reference no longer exists", your branch predates the
  browser pick: merge the lead's branch. Open your frames with `Read` and judge
  them yourself before reporting.
- **Report once, when your brief's ending step is reached** (or you are blocked
  for good): one `send_message` to the lead's session with your branch, its head
  commit, what is built, what is left, what you need changed outside your files,
  and the paths of the frames that show it. Frames worth showing are committed
  as JPEGs under `docs/remove-before-merging/frames/<your package>/`.
- **A frame for the board is a pair**: the same camera pose before and after —
  the three.js look beside `real`, or the cube before a move beside the cube
  after it — named `<shot>-before.jpg` and `<shot>-after.jpg`, with the command
  that reproduces the pose in your report. The first pair's pose, for any later
  frame of the inlet from above: world 1,
  `--shot <name>:19.968265,4.750977,10000,0,0` (the inlet's beach, 10 km up,
  facing north, level, clock unset); its three.js side is
  `docs/remove-before-merging/frames/baseline/first-tile-10km-{plain,fine}.jpg`.
- **Merged is not wired**: your work ends plugged in where your brief says, on
  the page, reachable by a person.

## Built, in flight, left

- **Built**: the browser pick — a WebGPU launch probes the installed Chromiums
  for one whose device survives a canvas present.
- **Built**: the air as lookup tables, `@/nature/shared/air` — merged at
  ca7d8175 from 09c02e09, gates green on the merge; nothing draws with it yet.
  `createAirTables(device, ground)`, `refresh(encoder, view)` each frame, the
  tables as the whole of bind group 2 (`AIR_GROUP`), and in WGSL `airSky`,
  `airReach`, `airSunlight`, `airSkylight`, `airKept`. Within 2.6 % of the
  cube's sky at a 9° sun; at −3° the cube's own coarse multiple-scattering table
  is the difference. Its session's full report, with the adoption steps, is
  `docs/remove-before-merging/island-one-renderer-k590dv/report-air-tables.md`.
  Owed by others: the cube's fitted air moves into the same slice on
  `claude/island-nature-outdoors`, so that branch's `index.ts` there is a union
  when it meets this one; `@/gpu/shared/shader`'s barrel pulls `node:vm` into
  browser bundles (the kit's to split); island's `Elevated` and kernel's
  `WithHeight` declare the same member (the renderer's to fold).
- **Built**: the frame kit, `@/gpu/shared/{shader,view,frame,bloom,temporal}` —
  merged from 57658778, gates green on the merge. The cube imports all of it
  back and its frames did not move: six outdoor eyes and twelve indoor scene
  frames pixel-identical to a reference shot at the code before the move (two
  runs of the same code differ by up to mean 1.39, so a first run of a fresh dev
  server is noise, not a change).
  `createTemporalResolve(device, { unitMetres, skyMetres, consoleName, drowsiness })`:
  the cube passes 1, the island 0. The type `TemporalResolve` is not exported
  until the island names it. Pairs under
  `docs/remove-before-merging/frames/gpu-kit/`.
- **In flight**: rivers as a pure model (`claude/island-rivers`): a drainage
  network per world from its seed, judged on maps of both worlds, with the seam
  by which the land's height would read it designed and not built.
- **In flight**: baseline frames of the cube's beach and the island's shore on
  WebGPU for the board; the climate model (temperature, moisture, snow line,
  biome weights, judged on Earth); the board keeper, which takes "add this" from
  the lead, publishes the board's Artifact and relays the operator's comments.
- **Left, wave 1**: the frame kit moved from `src/cube/pages/cube` into `gpu`;
  outdoors moved from `src/cube/widgets/outdoors` into `nature`; the island's
  raw-WebGPU renderer drawing land tiles as look `real`.
- **Left, wave 2** (parallel, on the new renderer): sea on the planet; air
  tables and sky; land materials with the cube's sand near the eye; trees;
  clouds; exposure, bloom and the temporal rung with a frame-time pass.
- **Left, wave 3**: the board's open items (straight coasts, forest from 300 m,
  meadow clearings, snow and alpine stripes, inside a cloud, the sea's 256 m
  repeat, swell heading from wind), then three.js removed.

## DRY notes

- One hash, one swell train, one shore level already live in `gpu` and `nature`;
  every piece moved there keeps a single home, and the cube imports it back
  rather than keeping a copy.
- The island's TSL sea, air and clouds are not ported: the cube's WGSL replaces
  them, generalised. Only what the cube has no counterpart for — tile land
  colour, trees, the coast field — is rewritten in WGSL.
- The tile quadtree, the worker-built meshes and the eye model are reused by the
  new renderer as they stand; only the drawing changes.
