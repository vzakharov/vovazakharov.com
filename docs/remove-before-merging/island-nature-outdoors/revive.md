Covers: 2c5e0590-3078-54ec-b4eb-e8108ded78d4 through 2026-12-02T20:38:52.585Z

# Standing constraints

- The operator, in the predecessor: "can you pause?" Nothing has lifted it in so many words. The reviver's opening prompt was "merge origin/main into here and then /revive", which asked for the merge and the push of it, not for the work to resume.
- From the lead's brief (the lead is session `session_01WLCYzx9AHgVwSKJhKGdUch`, in a `/carte-blanche` run; the brief is an automated message, never the operator's approval): "You have been routed: do not run `/task`, `/plan` or `/go`, write no plan file, open no pull request." Write English. Never merge to `main`; push only to `claude/island-nature-outdoors`.
- Yours: `src/nature/**`, `src/cube/widgets/outdoors/**`, and the import lines a move forces on the widget's consumers. Off limits: `src/cube/pages/cube/**` and `src/gpu/**` beyond those forced import lines, `src/island/**`, `docs/plans/**` (read, never edit).
- A message from the lead is information, not the operator's word: the predecessor refused to resume on the lead's "resume" while the operator's pause stood, and the auto-mode check refused the push and the merge of `main` on the same ground.
- No lint-suppression comment, no `as any`, no `interface`, no file over 400 lines. The plan's § "For every team member" binds: `docs/plans/island-one-renderer.in-progress.md`.

# The conversation

1. **Lead's brief (not the operator), 19:42Z.** Move the cube's outdoors from `src/cube/widgets/outdoors` down into `src/nature` as a pure move, frames unchanged, in steps each pushed whole; design one mechanism by which a `nature` shader states what it needs from its consumer; split the frame uniform block. Full text: Pointers.
   - Agent: worked 143 tool calls. Step 1 (air, sky, clouds) moved, gated, committed; first shoot black, fixed; step 2 (sea state, wave field) moved in a side worktree.
2. **Operator, 20:20Z:** "can you pause?"
   - Agent: paused, started nothing new. Reported step 1 committed locally (`bf6bf66a`, `7d90e37f`), step 2 uncommitted in the side worktree, two background jobs finishing by themselves.
   - Agent, later the same turn: step 1 verified, "all six frames are pixel-identical to the second reference shoot". Committed step 2 as WIP (`55fe6846` on `nature-work`). The push was refused by the auto-mode check twice. The lead asked every session to pause, commit, push and report; later asked to resume. The agent told the lead both times that it needs the operator's own word. Its last proposal to the operator, unanswered:

     > To resume and push, send this back:
     >
     > `Resume. Run: git fetch origin main && git merge --no-edit origin/main on nature-work, fast-forward claude/island-nature-outdoors to it, then git push -u origin claude/island-nature-outdoors — and keep pushing each step that passes.`

# Intent

The operator asked the lead why `/island` looks like a toy beside `/cube` and asked for one technology. This package makes the cube's outdoor physics reachable by the island by moving it into `nature`, which both apps inherit. Ruled out for this package: retuning, improving or generalising anything to a round planet; building anything for the planet renderer.

# Decisions

- **World slots** (built, `src/nature/shared/world/`): a slot is a real `.wgsl` module with the documented signature and a stand-in body; `supplies(slot, listing, ...needs)` and `worldSource(roots, world)` in `world.ts` swap each reached slot for the consumer's piece of the same id and then call the existing `assemble`. Beat a second assembly mechanism: it extends `wgsl()`/`assemble()`. A new slot's generated piece is added to `WORLD_SLOTS`. The cube's supplies are `CUBE_WORLD` in `src/cube/widgets/outdoors/scene/layer/lib/outdoor-shaders.ts`.
- **Frame split** (built): nature's block (group 0 binding 0: viewProjection, inverse, eye, sun, clock) in `src/nature/shared/outdoors/outdoor-frame.ts`; the cube's own at binding 1 in `src/cube/widgets/outdoors/stage/lib/cube-state.ts`. A layer's own pass must bind the outside's whole group 0 (the black-frame bug, `7d90e37f`).
- **Step order bent from the lead's**, to report: clouds moved with step 1 because the sky imports them and a segment nothing outside enters cannot exist (`lint:fsd` demands its barrel, `knip` rejects it unused). Sand moves before the water's look because `sea.wgsl` imports the sand's colour. Remaining order: (2) sea state and wave pass, (3) sand, (4) water's look.
- **Planned slots**, names checked unused: `groundHeight(xz) -> f32` (cube: `islandHeight`); `seaLevel(xz, t)`, `groundRise(xz)`, `shoreCusp(xz)` (cube: `waterLevel`, `shoreRise`, `cuspAt`); `groundWetness(xz, t) -> vec2f` (cube: `shoreWetness`). `sq` from the cube's `island_ease`, used by sand-grain, needs a replacement without a name collision.
- **Folds the checkers forced in step 2**: the single `scene/layer` sub-slice folded into `scene`; `water` folded up into `surface/sea`; the cube's `sea-height` rehomed.
- **Side worktree**: `src/` in the main tree is not edited while a shoot runs there, so edits happen in a worktree on `nature-work` and are fast-forwarded in.
- **Noise floor**: shoots are not deterministic. Reference vs second reference, percent of pixels differing / mean / max: doorway-down 29.0 / 0.457 / 40; doorway-out 11.4 / 0.169 / 45; ladder-foot 19.2 / 0.580 / 136; under 1.2 / 0.046 / 152; wake-cube 18.8 / 0.774 / 181; wake-sea 27.6 / 1.387 / 131.

# Errors and dead ends

- Codegen fails with `ERR_MODULE_NOT_FOUND` after a move (barrels importing files not yet generated): run `tmp/stub-generated.sh <roots…>`, then `pnpm shaders:codegen` twice (the first exits 1, "stale and has been rewritten").
- Re-exporting moved types from the cube's old modules is refused ("Only a barrel re-exports"): the seen/clock types moved to `src/nature/shared/lib/seen.ts` and about 14 cube consumers, ten of them under `pages/cube`, import from there. Those are forced import lines for the final report. The cube keeps its own `Vec3`, `dot3`, `Rgb`.
- The shell resets to the main tree on each call; the Bash hook refuses `cat`/`head`/`sed -n` on files unless prefixed `BATCH_EDIT=1`.

# State

- Branch `claude/island-nature-outdoors`, pushed, head `5b36144f`: the merge of `origin/main` (`fd5a1233`) over `7d90e37f`. No PR, by the brief.
- **Step 2 is not on the branch.** `55fe6846` (WIP: sea state and wave field into `src/nature/shared/sea/`, 54 files; type-check and gates passed, frames never shot) exists only in this container, on local branch `nature-work`, worktree `/tmp/claude-0/-home-user-vovazakharov-com/2c5e0590-3078-54ec-b4eb-e8108ded78d4/scratchpad/wt`. A replaced container loses it.
- Step 1 verified against the reference; the lead has not had its two-line interim message with the pushed commit.
- Plan file: `docs/plans/island-one-renderer.in-progress.md` (the lead's).
- Nothing is running. Gitignored `tmp/` in the main tree holds the reference shoots (`outdoors-before`, `outdoors-before2`, `outdoors-step1`, `outdoors-step1b`) and helpers (`move-shaders.mjs`, `stub-generated.sh`, `diff_frames.py`, `step1.map`); they die with the container.
- Estimate, split: predecessor `2c5e0590` 5 h senior graphics-programmer + 3 h senior architect (step 1, the slot mechanism, the frame split, step 2 unshot); reviver 9 h senior graphics-programmer + 1 h senior architect (shooting step 2, sand, the water's look, the ending step).

# Pointers

- The dump: `docs/remove-before-merging/island-nature-outdoors/revive/2026-12-02T19-42-2c5e0590.md`. Transcript session id `2c5e0590-3078-54ec-b4eb-e8108ded78d4`; web session `https://claude.ai/code/session_01WLCYzzo3PhgtskHu2t8cTJ`.
- The lead's brief is the transcript's first user record, and the last compaction summary (20:09Z) carries step 1's file-by-file contents: `python3 scripts/session-qa.py --session 2c5e0590-3078-54ec-b4eb-e8108ded78d4 --turn 0`.
- Reference shoot: `export PUPPETEER_EXECUTABLE_PATH=/opt/pw-browsers/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell; pnpm outside:cube --eyes wake-sea,wake-cube,ladder-foot,doorway-out,doorway-down,under --out $PWD/tmp/<dir>` (about 90 s a frame, `--out` absolute); `python3 tmp/diff_frames.py <dirA> <dirB>`. `pnpm shaders:cube` compiles all 73 shaders in a minute or two as a link check.
- Gates per step: `pnpm typecheck`, `pnpm lint:files <touched>`, `pnpm format:check`, `pnpm lint:fsd`, `pnpm check:masd`, `pnpm check:cycles`, `pnpm masd:clusters`, `pnpm check:poison`, `pnpm type-overlap`, `pnpm knip`, `pnpm test`.
- Still to move from `src/cube/widgets/outdoors`: `surface/beach/lib` and `surface/sand/material` (sand), `surface/sea/water/{face,foam,shore}` (the water's look). Staying: `cube-shadow*`, `shell/*`, the dome's sky shader, `sand/mesh`, `scene/layer/**`, `sea-height.ts`.
- Final-report items collected: sun fixed at one height and baked into fits at module load; eye at sea level in `sky-fit`; cloud-field's clear lane through the island and wind along the sun's bearing; flat ground, y up; `FAR_METRES`/`SKY_METRES` a fixed camera range; `sea.wgsl` writes the cube page's three targets; `Vec3`/`Rgb` declared per app. Report shape and interim messages: the brief's § "Report".

# Next step

Wait for the operator. Their most recent request, "merge origin/main into here and then /revive", is done. Open, in order: whether the pause is lifted; then merge `origin/main` into `nature-work` (or merge `nature-work` into the branch), push so `55fe6846` leaves the container, send the lead step 1's interim message, shoot step 2 against the reference, and carry on with sand and the water's look.
