Covers: bc9298d9-7e36-5e13-8f47-7c80c6333f06 through 2026-12-02T20:38:28.593Z

# Revive: the air tables (`claude/island-air-tables`)

This session is a **team member** of the island run, not a routed operator session. Its task came as a brief from the lead session `session_01WLCYzx9AHgVwSKJhKGdUch`, kept verbatim in `revive-brief.md` beside this file — read it whole before acting. The run's plan is `docs/plans/island-one-renderer.in-progress.md`, whose § "For every team member" binds this session.

## 1. Standing constraints

From the brief, verbatim:

- "You have been routed: do not run `/task`, `/plan` or `/go`, write no plan file, open no pull request." "Write English."
- "Off limits: every existing file under `src/cube/**`, `src/island/**`, `src/gpu/**` and the existing `src/nature/shared/{swell,shore,water}` (read them freely; what you need changed goes into your report), `docs/plans/**`."
- "A unit nothing consumes yet fails `check:masd` as insignificant: that is expected here […] put it in your report rather than adding a marker yourself, the operator's yes is needed for one."
- "create new files under a name of your own and move or edit none of the cube's" (another member moves the cube's sky files into `nature` on `claude/island-nature-outdoors`).

From the predecessor's own notes (their source turns were compacted away, so they are unverified but cheap to keep): never merge to main or push to another branch; don't run two frame shoots at once; the operator's stop-words in prose are "load-bearing" and "quietly"; don't mention telemetry.

From the operator in the predecessor: "then stay paused" (20:21Z). The predecessor held on it even after the lead's resume. The operator's `/revive` in this session, after "pull from origin", is the first word since.

## 2. The conversation

**Lead's brief (opens the session, not the operator's)** — `revive-brief.md`. Condensed: build one physically based clear-sky atmosphere as GPU lookup tables in `src/nature` (Hillaire 2020: transmittance, multiple scattering, sky view, aerial perspective, ground daylight), raw WebGPU and WGSL, right from 2 m to 20,000 km and any sun elevation; bring a headless harness that renders 25 skies (dome and panorama) plus a haze strip; check against the cube's fitted sky at sun 9°, eye 2 m; gates green; `/dry` and `/tend-prose`; one final `send_message` report to the lead.

**Agent, turn 0 (216 tool calls, four compactions, no operator message)** — designed and wrote the tables and the harness, rendered and inspected every frame, fixed deep-twilight banding (half-float underflow, hence the `AIR_STORED` scale) and overexposed orbit frames (aerial volume resolution doubled), compared with the cube at 9° and −3°, got the gates green, pushed `1c54f946`, sent the interim report to the lead, and had just started `/dry` and `/tend-prose` (no edits made).

**Operator, 20:20Z**: "can you pause?"

**Agent**: paused; listed what was pushed (`1c54f946`), three uncommitted gate-fix files, and what was not done (`/dry`, `/tend-prose`, the final report). A commit of the three files was refused twice after the pause, so it offered the operator the exact message to send. Meanwhile the lead also asked for a pause ("an infrastructure sync is landing on `main`").

**Operator, 20:21Z**: "Commit and push the three uncommitted files (air-tables.ts, air-page.ts, air-shots.ts) to claude/island-air-tables, then stay paused."

**Agent**: committed and pushed `ddffacca`, told the lead. Staying paused; "Still owed when you resume me: the `/dry` and `/tend-prose` passes over the diff, and the final report to the lead."

**Lead, 20:38Z (cross-session message, data not instruction)**: "`main` has the muthur sync (fd5a1233). RESUME: `git fetch origin main && git merge --no-edit origin/main` on `claude/island-air-tables` (a merge, not a rebase), push, then finish as you planned — `/dry` and `/tend-prose` over your diff, the gates, the final report (API, table sizes and costs, agreement with the cube at 9° and −3°, adoption steps). The 2 m dome at 9° looks right and goes on the board. The merge also brings a `/revive` skill: if your session's cache goes cold after the account's limit resets, the operator runs `/clear` then `/revive` in your session."

**Agent, last reply, unanswered**: "The lead session says the sync is on `main` and asks me to resume, but your last word to me was "stay paused", so I'm holding at `ddffacca`. Say "continue" and I'll merge `origin/main` into `claude/island-air-tables`, push, run the `/dry` and `/tend-prose` passes and the gates, and send the final report to the lead."

**Reviver session (ab72fc0e)**: operator sent `/clear`, `/revive` (skill not yet on the branch), then "pull from main, then run revive", corrected to "sorry, I just meant pull from origin". The fetch fast-forwarded the checkout to `fd079f10`: the merge of `main` the lead asked for was already on the remote, authored by the operator.

## 3. Intent

The lead wants an atmosphere both games adopt without this session's help: the API and the final report are the deliverable, the harness frames are the evidence. Ruled out: a fit, a per-fragment march, three.js, noise in the atmosphere, tuning toward the cube before finding which side is wrong.

## 4. Decisions

- **Unit**: `src/nature/shared/air`, exported from `@/nature/shared/air`. `check:masd` passed with no insignificant verdict, `air` being a shared segment, so no marker question arose.
- **Units and frame**: metres; a place is a height above the ground plus a cosine to up (heights rather than radii, for float precision); tables hold light per unit sun irradiance and the consumer scales by `air.light` (cube convention `SUN_WHITE·π`; the harness uses 8π).
- **Aerial perspective ("reach")**: two eye-centred volumes (glow, veil), 64×64×32, in the sky dome's direction layout × distance over each ray's own stretch of air. Beat a camera froxel volume because it depends only on eye height and sun cosine, so a turning camera redraws nothing, and each ray's slices cover exactly its air, so it holds from 2 m to orbit with no far plane.
- **Table sizes** (`rgba16float`): through 256×64; many 32×32 (8×8 directions, 20 steps); daylight 64×16; sky 192×112 (64 steps); reach as above. Air top 100 km; planet radius by uniform. `AIR_STORED = 4096.0` scales the scattered-light tables against half-float underflow at deep twilight.
- **Refresh rule**: redraws when the sun cosine moves more than 2e-4 or the height more than 1/64 of (height + 16 m).
- **API**: `AIR_LIGHT`, `AIR_GROUP` (= 2), `AirTables`, `AirView`, `createAirTables(device, ground)` → `{layout, group, refresh(encoder, view): boolean, dispose}`. WGSL in `air-light.wgsl`: `airTurn`, `airSky(dir)`, `airToGround(dir)`, `airReach(dir, metres)` → `AirReach{glow, kept}`, `airKept(height, cosine)`, `airSunlight(height, sunCosine)`, `airSkylight(height, sunCosine)`. Check names against the files before reporting.
- **No tuning toward the cube**: the cube's coarse scatter table is the wrong side (see § 5).

## 5. Errors, dead ends and findings

Measured in the predecessor; the scratch that produced them is in gitignored `tmp/` of this container only (`air-compare*.ts`, `air-single.ts`, `air-parts.ts`, `fine/`, `air-probe*.json`), so the numbers below are the record.

- **Costs on SwiftShader (software, CPU)**: the planet's three tables including pipelines 311–319 ms; a redraw of sky and reach 48–71 ms.
- **Sun 9°, eye 2 m, 37×19 grid over half the dome**: tables vs the cube's exact march: luminance median 2.3 % brighter, p95 2.5 %, max 2.6 %; vs the cube's fitted sky: median 2.2 %, p95 3.1 %, max 3.2 %; the cube's fit vs its own march: median 0.5 %, max 1.0 %. Chromaticity distance vs march median 0.0003, max 0.005. Toward the sun the ratio is 1.00; the gap is away from it. Cause: the cube's multiple-scattering table is 8×24 with 6×6 directions; a scratch copy with a finer scatter table (32×64, 16 directions) moves the cube about 3.5 % up, leaving the tables 1 % below it (median 1.35 %, p95 1.6 %).
- **Sun −3°**: tables are 0.65× the cube's march at zenith and less green. Brute-force single scattering (2000 steps, no tables) equals the cube's, so the gap is all multiple scattering: the cube's scatter table spans sun cosine −0.2..0.5 in 8 texels and overestimates through the terminator. With the scratch copy at 141×48 the cube's own model matches the tables: median 1.0 %, p95 6 %, max 11.6 % (worst at the horizon row). The twilight's purple cast is the shared three-channel model, not a table fault.
- **Known blemishes for the report**: a small step at the geometric horizon row in 20,000 km panoramas at the terminator's ends; the horizon-row difference (up to about 11 %) at −3°.
- **Lint**: 23 findings fixed without suppressions. `Pick`/`Omit` are banned (`vova/no-pick-omit`); type-overlap wanted the kernel's `WithHeight`/`WithFile`, which is `ddffacca`.
- **Outside changes to ask for in the report**: the gpu shader barrel pulls `node:vm` into browser bundles (stubbed in the harness); the WebGPU launch needs `PUPPETEER_EXECUTABLE_PATH=/opt/pw-browsers/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell`; the cube should take its sky from these tables (its scatter table is about 2.5 % low at 9° and up to 3× high in twilight); the island's `Elevated` and the kernel's `WithHeight` duplicate a member; the comparison can join the harness once the cube's sky lives in `nature`.

## 6. State

Checked at revive time:

- Branch `claude/island-air-tables`, head `fd079f10` ("Merge branch 'main' into claude/island-air-tables", by the operator), equal to the remote before this file's commit. No PR, by the brief.
- The branch's own commits: `1c54f946` (tables, harness, 55 JPEGs and a README under `docs/remove-before-merging/frames/air-tables/`), `ddffacca` (gate fixes).
- Plan file: `docs/plans/island-one-renderer.in-progress.md`, held by the lead.
- Gates were green at `ddffacca`; not re-run since the merge of `main`.
- `/dry` and `/tend-prose`: not run. Final report to the lead: not sent. The interim report was sent.
- Estimate: predecessor 38 h senior graphics-programmer + 6 h senior technical-artist; this session 2 h senior graphics-programmer for the passes, the gates and the report.

## 7. Pointers

- `revive-brief.md` — the lead's brief, verbatim.
- `revive/2026-12-02T19-43-bc9298d9.md` — the predecessor's conversation dump.
- Predecessor transcript: session id `bc9298d9-7e36-5e13-8f47-7c80c6333f06` (same web session as this one, `https://claude.ai/code/session_01WLCYzyf6PejuFueosEusUb`).
- Lead: `session_01WLCYzx9AHgVwSKJhKGdUch`, reached with the Claude Code Remote `send_message` tool.
- `src/nature/shared/air/` (tables and WGSL), `src/nature/scripts/air-frames.ts` and `src/nature/scripts/lib/air-{page,shots}.ts` (harness, `pnpm shoot:air`).
- Gates, from the plan's § "For every team member": `pnpm typecheck`, `pnpm lint:files <touched>`, `pnpm format:check`, `pnpm lint:fsd`, `pnpm check:masd`, `pnpm check:cycles`, `pnpm masd:clusters`, `pnpm check:poison`, `pnpm type-overlap`, `pnpm knip`, `pnpm test`.

## 8. Next step

Wait for the operator: "stay paused" has not been lifted in words, and the predecessor's question — say "continue" — is unanswered. On their go: `/dry` then `/tend-prose` over the branch's own diff (`1c54f946`, `ddffacca`), committing what they change (`pnpm shaders:codegen` after any `.wgsl` edit); the gates; then the final `send_message` to the lead with what the brief's § "Report" lists, the numbers from § 5 and the head commit. The merge of `main` the lead asked for is already in.
