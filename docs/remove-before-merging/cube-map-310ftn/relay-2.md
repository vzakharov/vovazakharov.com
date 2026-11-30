# Relay 2 — the cube's map, held doors and the build's commit

## 1. Standing constraints

None stated beyond the repo's own rules. Operator preferences in force: Russian,
informal «ты», name «Вова»; don't block parallelizable work on questions;
archive sessions no longer needed unasked; avoid "load-bearing" and "quietly".

The muthur sync offer was made; do not make it again.

## 2. The conversation

0. **Operator (launch):** `/relay take claude/cube-map-310ftn — карта сделана и
на превью, ждём ответа про потолок памяти и плотность порталов` **Agent:**
   attached, archived the predecessor session, reported the branch and the two
   open questions (memory cap; portal density).
1. **Operator** (screenshot of floor 15 at a door, quoting «Не проверено вживую.
   Как карта видит сквозь открытую дверь, я так и не посмотрел…»): «да вроде
   никак (см. скриншот). не уверен как проверить сборку. 1-2 пока не меняем»
2. **Operator** (mid-turn): «урл -- место где можно перепроверить в хедлесс
   браузере» **Agent:** decoded the URL's address (floor 15, room 9073/19, south
   door), showed `sighted` sees three rooms through it, reproduced live in
   headless on the preview (the store got the rooms beyond); concluded the tab
   ran the build before last (the page carries no build marker, Pages caches 10
   min); offered a build marker; made the muthur sync offer.
3. **Operator:** «да, всё заработало. давай при открытии страницы сообщение в
   консоль с номером сборки»
4. **Operator** (mid-turn): «а какая у нас сейчас плотность порталов примерно
   получается?» **Agent:** 1 portal per 960 rooms from floor 6 (~1 door in 60;
   floor 15 has ~268M rooms, ~280k portals); moved the commit read into the
   shared site config (f6088fb2, since reverted); asked to approve a
   `no-console` suppression for a `console.info` line.
5. **Operator** (screenshot at another door): «1- а как правильно в консоль
   писать? 2- с дверью всё-таки не так: смотри -- фактически я вижу только
   следующую комнату и ту что за ней (тупик) -- а карта рисует всё так, как
   будто я уже прошёл через дверь (комнаты слева и справа после прохода, ну и те
   что дальше открываются)»
6. **Operator** (mid-turn, quoting «Сейчас поправлю расчёт, чтобы проём учитывал
   просвет с глубиной коробки и открытую створку.»): «и положение игрока, да?
   (если он стоит левее, он будет видеть то что справа, и наоборот)» **Agent:**
   fixed the doorway (bb071752): rays must clear the jambs at both frame faces
   and the open leaf stops them; on the operator's second address the rooms
   gathered through the door fell from 11 to 4; position already counted (rays
   leave from the eye each frame); answered that `console.info` with a
   point-of-use suppression is the right way, asked again.
7. **Operator:** «давай чтобы не заморачиваться с консолью -- просто какую-то
   консольную функцию, которая возвращает номер сборки» **Agent:** added a
   global `build()` on every site (e6592c58), verified on the preview.
8. **Operator:** «у нас вроде есть набор функций cube.(...), чем просто голый
   "build"» **Agent:** moved it to `cube.build()` beside the drowsy eye's knobs,
   dropped the global, reverted the all-sites commit read (6a771142); verified
   `cube.build()` → `'6a771142'` on the preview.
9. **Operator** (quoting «Сейчас на всех этажах один портал на 960 комнат,
   поэтому на 15-м ты гулял час и не нашёл ни одного»): «какая гистограмма
   количества дверей, которые надо открыть, чтобы попасть на портал?»
   **Agent:** simulated on floor 15's real plan (100 random starts, breadth-
   first explorer opening each door once): mean 77, median 46, p90 193, p99
   285; 1 door in 75 a portal in a 200×200 patch; gaps are 51% of walls.
10. **Operator:** «193 двери это сколько по времени примерно?» **Agent:** ~30–65
    min at 10–20 s a door (walk 3.6 s a room, run 1.4 s; median 8–15 min); the
    walking per door is guessed, not simulated. (verbatim in Last agent turn)

## 3. Intent

A minimap that rewards exploration without giving the maze away: only what a
line of sight really reaches, a held door included. The memory cap and the
portal density stay as they are for now («1-2 пока не меняем»). A way to tell
which build a tab runs, kept inside the cube's console object.

## 4. Decisions

- **Doorway as an aperture** (`src/cube/features/atlas/sight/model/passage.ts`):
  clear between the jambs (`DOORWAY_CLEAR`, now exported from the world entity
  and used by the leaf's hinge too) at across −deep, 0 and +deep, plus the leaf
  as a segment; a leaf hit past the wall takes the room beyond and stops. Beat
  the zero-depth slit, which let slanting rays into side rooms.
- **`cube.build()`** beat a global `build()` (operator, message 8) and a
  `console.info` line (suppression never needed). It exists only once WebGPU
  starts, since the drowsy eye installs `cube`.
- **Commit read stays in `sites/vova/next.config.ts`**: only vova reads it.

## 5. Errors and dead ends

- The first "door doesn't work" report was a stale tab, not a bug.
- `tmp/atlas/portal-doors.ts` timed out at 200×200 + 300 starts in the
  foreground; the 100-start run took ~minutes in the background.
- Bash `cat`/`sed -i`/heredoc-to-file are blocked by a hook; use Read/Edit/Write.

## 6. State

- Branch `claude/cube-map-310ftn`, draft PR
  https://github.com/vzakharov/vovazakharov.com/pull/297 (open, base `main`).
- Last pushed commit 6a771142; preview slot 1 (preview.vovazakharov.com) builds
  it.
- Plan: `docs/plans/cube-map.paused.md`.
- Nothing running: no PR subscription, no scheduled check-in; keepalive parked.
- Estimate: this session 1.5 h senior gameplay-programmer (stale-tab diagnosis,
  doorway aperture) + 0.5 h middle developer (`cube.build()`). Remainder handed
  on: 0.5 h senior gameplay-programmer (polish passes, PR refresh, squash
  proposal) + 1 h middle qa (walk the map in a real browser across floors,
  portals, held doors, reloads).

### Watches

(none)

## 7. Pointers

- `docs/plans/cube-map.paused.md` — the plan as built and what is left.
- `src/cube/features/atlas/sight/model/passage.ts` and `sighting.ts` — rays and
  the held door; tests beside them.
- `src/cube/pages/cube/ui/drowsy-eye.ts` — where `cube` gets `build`.
- `tmp/atlas/` is gitignored and gone with the container: `door-live.cjs`
  (headless, opens an address, presses M and E, dumps the `cube-map` store),
  `build.cjs` (asks `cube.build()`), `portal-doors.ts` (the door histogram;
  args: floor, starts, patch side).
- Republish: `gh workflow run preview.yml --ref claude/cube-map-310ftn -f
site=vova -f slot=1`; Pages serves it a minute or two after the run ends.
- Predecessor relay: `relay-1.md` beside this file.
- Transcript: https://claude.ai/code/session_01DaohkEGxjtZqhyv3SfubC5

## 8. Next step

Wait for the operator. Nothing they asked is pending; the last question
(message 10) is answered. When they return to land the work: `/go` Steps 3–4 —
`/polish`, flip the plan to completed, `/pr` refresh,
`/squash-message update-only` — then `/finalize` with `VET_MEADOW=1`.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Примерно от получаса до часа: на каждую дверь у тебя уходит 10–20 секунд, а 193 двери × 10–20 секунд дают 30–65 минут. Час на 15-м без портала, который ты прогулял, как раз примерно этот случай: самые невезучие 10%.

Откуда 10–20 секунд на дверь. Комната 5 метров, шагом ты проходишь её примерно за 3,6 секунды, бегом примерно за 1,4. На одну дверь в среднем приходится около 15 комнат. Пройти их все не нужно, большую часть просто видно, но до следующей неоткрытой двери обычно приходится дойти через 3–5 комнат, иногда с возвратом. Плюс около секунды на то, чтобы открыть дверь, и пара секунд, чтобы зайти и посмотреть, куда она ведёт.

Если так же пересчитать остальные цифры из гистограммы:

- **Медиана, 46 дверей:** 8–15 минут.
- **Среднее, 77 дверей:** 13–25 минут.
- **Самые невезучие 1%, 285 дверей:** 50 минут – полтора часа.

Это для исследователя, который не открывает одну дверь дважды и не ходит кругами. Без карты кругов больше, так что реальное время дольше. С картой ближе к этим цифрам, отчасти поэтому с ней и стало веселее.

Точность тут по порядку величины: время ходьбы между дверями я оценил на глаз, симуляция его не мерила. Если нужно точнее, могу научить скрипт считать пройденные комнаты.
```
