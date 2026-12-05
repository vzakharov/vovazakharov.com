# Relay 2 — cube portal floors, seen in the scene

## Standing constraints

None stated in this session beyond the operator's standing preferences in `operators/vzakharov.md` (address him as «Вова», «ты» in Russian; Russian replies to a message with no language of its own; stop-words "load-bearing" and "quietly"; archive no-longer-needed sessions unasked; never hand off or relay unasked — a keepalive's last wake parking is allowed).

## The conversation

1. **Operator:** `/relay take claude/cube-portal-floors-5mqf9n — PR открыт, план выполнен, нужна проверка в живой сцене`
   - **Agent:** attached to the branch (the auto-branch `claude/clever-pasteur-4tj0c4` delete was refused with `stale info` — it was never on origin), re-armed the review-board watch, read relay-1.
2. **Operator (mid-turn):** "you somehow managed to do screenshots all previous times, why not now"
3. **Operator (mid-turn):** "also render a preview"
   - **Agent:** dispatched `preview.yml` to slot 1 (the older-published slot; the first dispatch was denied by auto mode).
4. **Operator (mid-turn):** "allowed: gh workflow run preview.yml --ref claude/cube-portal-floors-5mqf9n -f site=vova -f slot=1 && sleep 5 && gh run list --workflow=preview.yml --branch=claude/cube-portal-floors-5mqf9n --limit 1 --json databaseId,status --jq '.[0]'"
   - **Agent:** re-ran it; the preview published (`Built vova from 60c875bd`). Found the screenshots fail because the environment's Chromium moved 151 → 158; shot all frames on the leftover 151 headless shell, fixed a bug in `portal-cube.ts` that kept the plaque frames from ever running, sent four frames, then found and committed the flag fix that makes Chrome 158 draw WebGPU on SwiftShader, verified on all 11 portal frames (verbatim in Last agent turn).

## Intent

See the portal-families work (relay-1, PR #301) working in the real scene, and have cube screenshots work in the container again as they used to.

## Decisions

- **`--use-angle=vulkan` in `WEBGPU_FLAGS`** (`src/scene/scripts/lib/cdp.ts`) — beat pinning `findChromium` to the old 151 build (it will vanish from the image) and `--disable-features=WebGPUSharedImageSwapChain` (works on 151 only). A probe of 5 flag sets × 3 builds: on 158 only ANGLE-on-Vulkan presents a WebGPU canvas; on 151 only ANGLE-on-SwiftShader-GL did. `launch` keeps `--use-angle=swiftshader` for callers whose flags name no `--use-angle`, so WebGL scripts are untouched.
- **Plaque frames scan minutes** — `shutOn` in `portal-cube.ts` looks from `AT` for the first minute shutting a portal of the floor (floor 6 has none at `AT`), instead of looking at `AT` alone.
- **«BΠCK IN 1:00» on floor 12 is not a bug** — `scriptOf` swaps Latin letters for the floor's invented glyphs from floor 9 on, and on floor 12 A is the first to go.

## Errors and dead ends

- `Instance dropped error in getCompilationInfo` on Chrome 158 — the GPU log says `Could not find SharedImageBackingFactory … WebgpuSwapChainTexture`. The 158 headless shell fails identically to full 158. Fixed by the flag above.
- A run's orphaned `next dev` held Next's lock and made the next run's dev server exit 1; killed by pid.

## State

- **Branch:** `claude/cube-portal-floors-5mqf9n`, clean, last pushed `8be7f0ff fix(scene): run ANGLE on SwiftShader's Vulkan when a script draws WebGPU` (before it `8b7216dd fix(cube): shoot the plaque in the first minute a portal of the floor is shut`).
- **PR:** https://github.com/vzakharov/vovazakharov.com/pull/301 — open, draft, `CLEAN`. Its body and squash proposal predate the two fixes; both are script-only and change nothing served.
- **Preview:** slot 1, https://preview.vovazakharov.com/cube, built from `60c875bd` (the site is unchanged since).
- **Plan:** `docs/plans/cube-portal-floors.completed.md`.
- **Not run:** `./scripts/vet.sh`; the other WebGPU scripts (`door:cube`, `shaders:cube`, island's WebGPU shoot) on the new flags.
- **Estimate (this session):** 1.5 h senior graphics-programmer — a WebGPU crash under a software renderer is diagnosed by someone who knows browser GPU backends; 0.5 h middle qa — reading the shut-portal frames against what the plan promised. Relay-1's session keeps the feature's estimate.
- **Not seen in frames:** the arrival door swinging shut — the script shoots it held open.

### Watches

https://claude.ai/artifact/7zYtip4g1TXXSaxaoAwXYC

## Pointers

- `docs/remove-before-merging/cube-portal-floors-5mqf9n/relay-1.md` — the feature session.
- `src/scene/scripts/lib/cdp.ts` — `WEBGPU_FLAGS`, `launch`.
- `src/cube/scripts/portal-cube.ts` — `openOn`, `shutOn`; `pnpm portal:cube` writes `tmp/cube/portal/`.
- `src/cube/shared/lettering/script.ts` — `scriptOf`, why floor 12's A is a glyph.
- This session: https://claude.ai/code/session_01MZoAKAFD2XRvn2dLXh8V38
- Previous session: https://claude.ai/code/session_01MZoAKDyf1LDtGneTHGEHzu

## Next step

Wait for the operator: his look at the preview or the frames, comments on the review board / PR. `/finalize` when he asks for it; its squash proposal should then mention the two script fixes (`/squash-message update-only`).

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Вова, скриншоты куба снова снимаются на штатном Chrome 158, без всяких подмен. Чинили флагами запуска в `cdp.ts` (8be7f0ff, запушено).

**Почему сломалось:** окружение обновило Chromium со 151 до 158. В 158 холст WebGPU не может показать кадр, если ANGLE работает на OpenGL-эмуляции SwiftShader, а мы запускали именно так. Устройство отваливается на первом шейдере, отсюда `Instance dropped`. Нужно, чтобы ANGLE сидел на том же SwiftShader Vulkan, что и сам WebGPU, это `--use-angle=vulkan`. Я перебрал 5 наборов флагов на трёх сборках: на 158 работает только этот вариант, на 151 наоборот работал только старый.

**Проверено:** `pnpm portal:cube` на 158 снимает все 11 кадров, табличка совпадает пиксель в пиксель с кадром со старой сборки. Остальные скрипты, которые рисуют WebGPU (`door:cube`, `shaders:cube`, остров на WebGPU), берут те же флаги, так что должны ожить тоже. Отдельно я их не гонял. Скрипты на WebGL оставил как были.

Ветка чистая, превью на https://preview.vovazakharov.com/cube по-прежнему актуально: оба коммита только про съёмочные скрипты, на сайт они не влияют.
```
