# Relay 1 — the cube's map

## 1. Standing constraints

None stated beyond the repo's own rules. Operator preferences in force: Russian,
informal «ты», name «Вова»; don't block parallelizable work on questions; archive
sessions no longer needed unasked; avoid the words "load-bearing" and "quietly".

## 2. The conversation

1. **Operator:** «давай сделаем карту в углу, где сейчас идёшь. вначале
   закрытая, открывается, когда увидишь соответствующий кусок. Люки на карте не
   видно, должен находить сам. Порталы (даже после того как поймёшь что они
   порталы) видно как обычную дверь. По умолчанию выключена, включается по M.
   При нажатии на карту показывается панабельно всё, где уже побывал.
   Запоминается разумеется локально, возможно через indexed db.»
   **Agent:** routed through `/task`, wrote the plan `docs/plans/cube-map.*`,
   judged no gate needed, renamed the branch to `claude/cube-map-310ftn`, opened
   draft PR 297, and built the first version: seen rooms from the mesh's `near`
   set, a chart of wall kinds, IndexedDB store, corner canvas, pannable overlay.
2. **Operator:** «а ещё: у нас же плотность порталов одинаковая на всех этажах?
   а то уже как будто час ходим, ни одного не нашли (на 15м)»
   **Agent:** yes, the same on every floor (`roomsPerPortal` 960); offered to
   raise it (e.g. to 240) — awaiting a yes.
3. **Operator** (on meadow-store): «возможно придётся выносить в общий метаапп»
   **Agent:** agreed the IndexedDB helpers are shared material.
4. **Operator** (on `features/atlas`): «если он insignificant то возможно
   получится наоборот»
   **Agent:** acknowledged; the checker in the end accepted the slice.
5. **Operator:** «собственно хранить можно наверное пройденные точки-направления
   взгляда, а карту вычислять уже налету на основании её отображаемого куска --
   иначе нам гипотетически придётся хранить неограниченно большой объём
   информации. но можно начать с варианта попроще, если уже сделал»
   **Agent:** kept per-room/per-wall records; argued the volume is bounded by
   what a player walks.
6. **Operator:** «с другой стороны что ни храни -- оно все равно будет
   гипотетически неограниченное на нижних этажах. можно писать занимаемый объём
   информации и позволять "забывать" выборочно»
7. **Operator:** «а можно типа иметь какой-то ценз сверху хранимого объёма, типа
   чтобы постоянно не плутать в одном и том же месте по 10 раз только. хотя
   конечно и так и так оно может навредить идее и ощущению игры. Пока просто
   чень бесит ходить и не находить :)»
   **Agent:** proposed a storage cap forgetting the oldest, a «помню N комнат»
   counter and a «забыть этаж» button — **awaiting the operator's answer**.
8. **Operator** (replying to «Проверка структуры приняла features/atlas как
   отдельный слайс»): «а почему кстати? давай на превью выложим, поиграюсь.
   карта же в HUD-е в углу где-то показывается, на неё не всегда переключаться
   нужно?»
   **Agent:** explained the modularity reason, published to preview slot 1
   (preview.vovazakharov.com), confirmed the corner map is a HUD overlay.
9. **Operator** (quoting «The map is hidden until M and shows the current floor
   north up, dark until a room has been in sight»): «тут важно чтобы НЕ
   показывались все стены, а только те, которые видишь, иначе проход по
   лабиринту будет значительно упрощён (увидел что дальняя комната тупик -- не
   идёшь туда; но в жизни ты видишь только одну стену и не будешь всегда знать
   что на остальных)»
   **Agent:** rewrote sighting as a raycast across the field of view; only
   walls a ray hits are recorded. masd:clusters forced the `sight/` and `map/`
   sub-slices. Republished.
10. **Operator** (on moving helpers at the dry pass): «эм, а почему её не
    провести и их не перенести сразу?»
    **Agent:** moved `answer`/`committed`/`openKept` to
    `src/scene/shared/lib/indexed-db.ts`, meadow store uses them.
11. **Operator:** «я не уверен что проверки ловят просто повторяемые хелперы
    (скорее нет чем да), поэтому за этим надо следить вручную»
    **Agent:** agreed; `/dry` reads by hand.
12. **Operator:** «давай справа-внизу, а то как-то слишком на себя внимание
    берёт»
    **Agent:** moved the corner to bottom-right, republished.
13. **Operator:** «при открытии двери не обновляется карта тем, что видно через
    дверь (при этом надо учитывать что проём двери не полный)»
    **Agent:** the held door now lets rays through only inside `DOORWAY_CUT`
    (portals excepted); test added; commit 6024b190, republished to slot 1. A
    held door untested live — headless capture doesn't walk.
14. **Operator:** «слушай, ну вообще мне стыдно признаваться, но с картой играть
    стало намного интереснее»
15. **Operator:** «(если эт овообще можно назвать "игрой", конечно)»
    **Agent:** replied in kind; reminded of the two open questions (cap/counter/
    forget-floor; portal density). (verbatim in Last agent turn)

## 3. Intent

A minimap that rewards exploration without giving the maze away: only what a
line of sight reached, holes never shown, portals indistinguishable from doors,
off by default, remembered locally. The operator ruled out showing all four
walls of a seen room. They are open to a memory cap but wary it may hurt the
feel; the real frustration is not finding portals.

## 4. Decisions

- **Raycast sighting** beat "rooms in the mesh + all their walls": the latter
  revealed dead ends (operator, message 9).
- **Records per room and per wall** (`what` ∈ room/east/south) beat storing
  view points and recomputing: simpler, bounded by walking; revisitable if the
  cap lands.
- **`sight/` and `map/` sub-slices** inside `features/atlas`: forced by
  `masd:clusters`.
- **IndexedDB helpers in `scene/shared/lib/indexed-db.ts`** now, not at a later
  dry pass (operator, message 10).
- **Corner bottom-right** (operator, message 12).
- **"Gap"**: a missing wall indistinguishable from a passage; drawn as nothing.

## 5. Errors and dead ends

- First version drew every wall of a seen room — rejected by the operator.
- A white page on plain `/cube` is the wake scene; captures use
  `?cheated_to=9`.
- Bash `cat`/`sed`/`tail` on files is blocked by a hook; use Read/Edit/Write.

## 6. State

- Branch `claude/cube-map-310ftn`; draft PR
  https://github.com/vzakharov/vovazakharov.com/pull/297 (open).
- Plan: `docs/plans/cube-map.paused.md` (done/left recorded there).
- Last feature commit 6024b190; preview slot 1 builds it.
- Nothing running: no keepalive, no PR subscription, no scheduled check-in.
- Estimate: this session 1 h senior game-designer + 5 h senior
  gameplay-programmer. Remainder handed on: 1 h senior gameplay-programmer
  (polish passes, PR refresh, whatever the two answers add) + 1 h middle qa
  (walk the map in a real browser across floors, portals, held doors, reloads).

### Watches

(none)

## 7. Pointers

- `docs/plans/cube-map.paused.md` — the plan as built, and what is left.
- `src/cube/features/atlas/` — `sight/` (raycast) and `map/` (store, paint,
  overlay).
- `src/cube/entities/world/model/chart.ts` — `shutOf`.
- `src/scene/shared/lib/indexed-db.ts` — shared IndexedDB helpers.
- `src/cube/pages/cube/ui/cube-scene.ts` — `here()`.
- `tmp/preview/atlas.ts` is gitignored and gone with the container: a CDP
  script that opened `/cube?cheated_to=9`, pressed M, clicked the corner and
  counted the `cube-map` store.
- Republish: `gh workflow run preview.yml --ref claude/cube-map-310ftn -f
site=vova -f slot=1`.
- Transcript: https://claude.ai/code/session_01DaohkEeK8b6EbmRuPmHZ4p

## 8. Next step

Wait for the operator's answers to the two open questions — the storage cap
with «помню N комнат» and «забыть этаж», and raising portal density
(`roomsPerPortal` 960 → e.g. 240). Implement what they say yes to and republish
to slot 1. Then `/go` Steps 3–4: `/polish`, flip the plan to completed, `/pr`
refresh, `/squash-message update-only`. At `/finalize`, `VET_MEADOW=1`.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
This was the earlier publish finishing, and it's the build I already checked: preview slot 1 holds 6024b190, which has the corner map bottom-right and the view through a held door. Nothing new to report.
```
