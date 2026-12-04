# Relay 3 — the cube map: console switch, export/import, portals, map controls

## Standing constraints

None stated beyond the repo's own rules.

## The conversation

The session opened on an auto-branch and was redirected to the existing cube-map
branch.

1. **Operator:** "let's add a console command (cube.<...>) to export/import the
   game state (indexed db). If can be done via clipboard, great. If not, then the
   least intrusive other way. use case: copying the "seen" state (mostly, but
   perhaps other state as well) between machines/browsers"
   - **Agent:** routed to `/task`; started looking at where the state lives.
2. **Operator:** "ah, we never merged "seen"; let's make it /from-branch
   claude/cube-map-310ftn then"
   - **Agent:** attached to `claude/cube-map-310ftn` (PR 297). Added
     `cube.export()` / `cube.import(line)`: gzip + base64 of every IndexedDB row,
     merged on import, nothing dropped. A page cannot write the clipboard from a
     console call (document not focused), so the recipe is DevTools'
     `copy(await cube.export())`.
3. **Operator:** "also, let's make the map turn on on cube.<smth> instead of the
   'M' button, and have the 'M' button change to switch between mini map and full
   map (also, navigation should still be possible when map is open). also,
   currently when opening the full map it seems to open at its last position, not
   the player's current position centered, let's fix that too while we're at it."
   - **Agent:** `cube.map()` toggles the map; `M` switches corner ↔ whole; Esc
     close removed so the walk stays free; whole map opens centred on the player
     and follows until panned. Ran `/polish`; its `/five-percent` review asked two
     things (sight only while the map is on; install `cube.build()` at mount).
4. **Operator:** "выложишь на превью 1?"
   - **Agent:** published preview slot 1; said the map is off until
     `cube.map()`.
5. **Operator** (on "Выключена, пока не наберёшь cube.map()."): "а, да,
   включённое состояние должно запоминаться"
   - **Agent:** the on/off state is kept in localStorage (`storedSwitch`, shared
     with the run/walk pace); verified on preview 1. Reported sighting cost ≈
     0.03–0.76 ms a frame.
6. **Operator** (on "Это примерно 0,03–0,76 мс на кадр здесь, на телефоне
   больше."): "а в воркере это делать нельзя, или это слишком мало чтобы даже
   париться об этом? но в любом слуаче да -- отмечать\n\n\nдавай ещё помечать
   обнаруженные (но только обнаруженные -- то есть хоть единожды открытые)
   порталы синим вместо красного (как обычные двери) на карте"
   - **Agent:** worker not worth it (floor plan and pose sent every frame, a
     frame of lag, postMessage costs about what the sighting does); sighting
     keeps recording always. Portals opened at least once are stored as their own
     rows and drawn in `--atlas-portal` blue.
7. **Operator** (mid-turn): "давай ещё добавим кнопки отдалить/приблизить/fit to
   screen на карту (можно повесить на , . / соответственно)"
8. **Operator** (mid-turn): "а, и center (ставит по центру и оставляет там при
   движении)"
   - **Agent:** whole map got Zoom out / Zoom in / Fit / Centre buttons and `,`
     `.` `/` `C`; presses queue so two in one frame both count; preview 1
     republished; review board republished. Still unanswered from polish: install
     `cube.build()` at mount. (verbatim in Last agent turn)

## Intent

A map of the cube that is a dev/power-user aid: off by default, turned on from
the console and remembered; its seen state portable between browsers; usable
while walking. The operator ruled out sighting only while the map is on ("в
любом слуаче да -- отмечать").

## Decisions

- **Console, not clipboard API**, for export: `navigator.clipboard` refuses a
  console-invoked write; `copy(await cube.export())` is DevTools' own.
- **`cube` is merged by several installers** (`src/cube/shared/lib/cube-console.ts`):
  each removes only its own keys, the global goes when empty.
- **Portal found = opened at least once**, stored as `east-portal` /
  `south-portal` rows beside the wall row; never inferred from `isPortal` before
  opening, so the map gives nothing away.
- **`C` for centre** — the operator named no key; `C` is unused.
- **Steer keys act only on the whole map**; on the corner they are dropped.
- **Fit stops following; centre resumes it**; zoom keeps the middle, so a
  following view keeps following.
- **Worker for sighting rejected** as above.
- **/dry's call left to the operator**: unify the wall-key builders across
  `sighting.ts`, `store.ts`, `portal-view.ts` — recommended leaving it.

## Errors and dead ends

- Headless Chromium has no WebGPU frames, so walking cannot be verified headless;
  start with `?cheated_to=2` or the player sees nothing (outdoors).
- A broken paste into `cube.import` failed with "Failed to fetch"; `unpack` now
  rethrows with "Not a line `pack` made: copy it whole and try again".
- One-slot press ref dropped the second of two presses in a frame; now a queue.

## State

- **Branch** `claude/cube-map-310ftn`, head `be6e3ca7` pushed, working tree
  clean.
- **PR** https://github.com/vzakharov/vovazakharov.com/pull/297 — draft, open,
  base `main`. Squash proposal comment current (refreshed for portals and the
  steer controls).
- **Plan** `docs/plans/cube-map.paused.md`.
- **Preview slot 1** carries `be6e3ca7` (run 47278656591, success).
- **Vet / finalize** not run since these changes. The branch touches
  `src/scene/shared/lib/indexed-db.ts`, so `/finalize` needs `VET_MEADOW=1`.
- Nothing running; keepalive stopped.
- **Estimate** (this session, whole job so far): 4 h senior gameplay-programmer —
  IndexedDB merge into a live map, a console namespace two layers share, portal
  records kept apart from walls, and a whole-map view that follows, zooms, fits
  and centres on queued presses; 0.75 h senior game-designer — what M, the
  pointer and the new keys do once the map no longer holds the body, and when a
  portal counts as found; 1 h middle qa — two-browser round trip, walking with
  the map open and finding a portal by opening it. No remainder handed on.

### Watches

https://claude.ai/artifact/HcKr4DRDqqWApnvDYTVD9E

## Pointers

- `src/cube/features/atlas/map/ui/atlas.tsx` — the map component: console
  switch, `M`, steer keys/buttons, frame tick.
- `src/cube/features/atlas/map/model/steer.ts` (+ test) — the whole map's view
  per frame: follow, zoom, fit, centre.
- `src/cube/features/atlas/map/model/view.ts` (+ test) — `framing` (fit).
- `src/cube/features/atlas/map/ui/store.ts` — IndexedDB rows, `discover`,
  export/import.
- `src/cube/features/atlas/map/ui/paint.ts`, `atlas.module.scss` — portal colour,
  steer buttons.
- `src/cube/shared/lib/{cube-console,packed,stored-switch}.ts` — console merge,
  pack/unpack, localStorage switch.
- `docs/remove-before-merging/review-focus.json` — review board focus.
- Review board: https://claude.ai/artifact/HcKr4DRDqqWApnvDYTVD9E
- Headless checks (gitignored, may be gone): `tmp/preview/{steer,walk-open,carry,live-check}.cjs`
  against `next dev -p 3123` in `sites/vova` with `NEXT_PUBLIC_SITE=vova`.
- Transcript: https://claude.ai/code/session_01MZoAKAwHYF9PNphmT3VTXc

## Next step

Wait for the operator. Pending from them: whether `cube.build()` should be
installed at mount (polish's `/five-percent` proposal), and their check of the
portal colouring and the zoom/fit/centre controls on preview 1.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Про воркер: можно, но выигрыш маленький. Подробнее отвечу в конце, сначала смотрю, как карта рисует двери и что знает об открытых.

Store first.

Store is done. Now the painter, the palette, and the hook in the frame loop.

Moving `take` below `write`.

Portals are committed and pushed; the preview is building. Waiting for it.

Preview 1 is up with blue portals. Now adding zoom −/+, fit and centre to the whole map: the view math first, then the buttons and keys.

The view math works: zoom, fit and centre are tested. Now the buttons and keys in `atlas.tsx`.

Lint and types pass. Formatting `steer.ts`, then checking the map in a browser.

Fit and centre work. Two zoom presses inside one frame only counted once, because the press slot held one value. Switching it to a queue.

Both presses count now. Committing, then preview and docs.

Всё на превью 1 (preview.vovazakharov.com).

**Порталы.** Синим становится только тот, что ты хоть раз открыл. Неоткрытый портал рисуется как обычная дверь. Находка хранится в IndexedDB отдельной записью, так что она переживает перезагрузку и переезжает вместе с `cube.export()` / `cube.import()`.

**Кнопки большой карты.** Внизу справа «Zoom out», «Zoom in», «Fit», «Centre». Те же действия на клавишах:
- `,` и `.` — отдалить и приблизить, центр экрана при этом стоит на месте.
- `/` — вписать в экран все увиденные комнаты этажа. После этого карта за тобой не ходит.
- `C` — поставить тебя в центр и следовать за тобой при движении, пока не потащишь карту. Клавишу для центра ты не назвал, взял `C`: она ничем не занята.

Клавиши срабатывают, только пока открыта большая карта; на маленькой ничего не происходит. Зум и центр проверил в браузере без экрана. Два нажатия в пределах одного кадра сначала засчитывались как одно, поправил: теперь копятся по порядку. Ходьбу с открытой картой так проверить нельзя (кадров WebGPU там нет), это остаётся на тебя.

**Про воркер.** Перенести можно, но смысла нет. Воркеру каждый кадр нужно отправлять план этажа и позу. Ответ придёт на кадр позже, а сама пересылка стоит примерно столько же, сколько расчёт (до ~0,76 мс). Отмечать увиденное и так продолжаем всегда, даже при выключенной карте.

Доска ревью обновлена: https://claude.ai/artifact/HcKr4DRDqqWApnvDYTVD9E

Из прошлого ревью без ответа остался один вопрос: ставить ли `cube.build()` сразу при загрузке страницы.
```
