# PR #331: feat(vova): arcade machines in the cube, each with a game of its own

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/331
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/cube-arcade-5e0u2h
- **Draft:** no
- **Merged:** _not merged_
- **Created:** 2026-12-25T11:39:52Z
- **Updated:** 2026-12-25T22:05:31Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 6

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T05** `.claude/voice/operators/vzakharov.md`:46 — unresolved — last: @vzakharov (human) 2026-12-25T21:44:29Z — "that's not needed" → [↓](#t05)
- **T06** `sites/vova/public/legal/privacy.md`:45 — unresolved — last: @vzakharov (human) 2026-12-25T21:45:36Z — "what relevance does "signed in or not" have here? we're just…" → [↓](#t06)
- **T07** `src/arcade/entities/game/act/model/outcome.test.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-25T21:47:45Z — "probably a controversial one, but: can we make `.test.` ling…" → [↓](#t07)
- **T08** `src/arcade/entities/game/act/model/outcome.ts`:23 — unresolved — last: @vzakharov (human) 2026-12-25T21:48:18Z — ""Log" sounds like so much more than this specific use" → [↓](#t08)
- **T09** `src/arcade/features/sound/chip/speech/config/phones.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-25T21:54:57Z — "is this (no this specifically but all of the sound stuff) DR…" → [↓](#t09)
- **T10** `src/arcade/shared/chance/chance.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-25T21:57:04Z — "does this belong here or in roll itself?" → [↓](#t10)

---

## Body

## Summary

- **Every arcade machine in the cube holds a playable game nobody designed.** A game is a sentence in a language of laws: an aim, what brings it about, a peril, a body, a place. The browser that shows a machine finds its game from the machine's number, and a critic plays each candidate before the machine takes it. Known games are written in the same language and serve only to measure how strange a machine is. Some machines cannot be won, on purpose. A machine's levels are its own, the same for everyone who plays it, so what the critic proved is what you get.
- **Races come out of general laws, not a genre.** A board may be larger than the glass, a vehicle may have grip, a rival goes for the same goal as you, and a goal may be met in order and more than once. Together they make a race with laps and places; apart they turn up in other games.
- **The language has a version.** A recorded score keeps the version it was won in, and a test tells whether a change leaves old games as they were.
- **Everything you see and hear comes from the same number**: the screen, the cabinet, the music, the title and the rule cards. The simulation is exact to the bit, so everyone finds the same game in the same machine.
- **Floor 10 is the arcade, with strays on other floors.** You sit down, your hands take the stick and the button, and the room fades as you play. One player has a machine at a time, and whoever stands near sees and hears their game. Playing is free; keeping a score costs 9 cubles, and the server replays the presses before it believes one. The machine asks after the last life, and also when you get up in the middle of a game. Tables start empty, and every name on them is a player's own.
- **A game can hold another one, and you see yourself go in.** The glass zooms into the thing you enter until the game inside fills the screen, and back out when you leave. The first card tells of every game behind the doors.
- **`/arcade`, unlisted, is an endless row of the same machines**, with a board for writing a sentence of your own. It has the cube's sign-in, purse and recorded scores, from the same code. Everybody sees the scores; signing in is only for adding one.
- **Each preview slot has its own cube backend and its own world**, and there is a third slot, so two branches no longer share one ledger.

The privacy page says what the arcade tells the server, that `/arcade` connects to it for every visitor, and that a recorded score is public under a player's ID, which nothing public ties to a Google account. "Delete my data" leaves recorded scores under the old ID, as it leaves rooms.

The Cube board has a zone for the arcades (`src/cube-board/`). The published board is not updated from here, since other branches add cards to it too.

Not decided here: what a room on floor 10 costs, which waits for a price curve.

## QA Checklist

- [ ] `sit-and-play` — open `/cube`, go to floor 10, walk up to a machine and press E. The eye comes up to the glass, both hands are on the panel, WASD and Space play, and the hands move with the presses.
- [ ] `fade` — play for a few seconds. The room's lens fades out; get up with E and it comes back.
- [ ] `get-up` — press E mid-game with a score. The machine asks whether to keep it, and you stand by it again once you have answered, or at a second E.
- [ ] `inner-game` — open `/cube#igEa1fU1krH9Jx3iJVY`, turn the pages of the first card with the stick, then touch what you hunt. The glass zooms into it, and zooms back out when you win or lose inside.
- [ ] `sound` — sit at five machines and listen. Each has its own tune, none sounds out of tune, and it stops when you get up.
- [ ] `phone` — play a machine on a phone. The touch stick and button work, and the glass is readable.
- [ ] `gamepad` — play one with a gamepad.
- [ ] `sign-score` — signed in, finish a round with a score that makes the table, and choose to keep it. The balance falls by exactly 9 cubles and your row blinks on the table.
- [ ] `no-cubles` — finish a round with fewer than 9 cubles. The glass says what it takes and charges nothing.
- [ ] `watch` — in two browsers, sit at a machine in one and stand by it in the other. The second sees and hears the first one's game and cannot sit down.
- [ ] `same-game` — open the same machine in two different browsers. Title, rules and game are the same.
- [ ] `stray` — find a machine on a floor far from 10. Its lettering is garbled and its game is stranger.
- [ ] `arcade-page` — open `/arcade`, walk along the row, play a machine, then watch the expert play it, with sound.
- [ ] `race` — on the board, write `order by touch against rivals as car in loop #3` and race: up is go, left and right steer, and the glass shows lap and place.
- [ ] `arcade-account` — on `/arcade`, sign in, lose a game with a score, and keep it. The corner shows 9 cubles fewer, and the row is there after a reload.
- [ ] `arcade-guest` — signed out, open `/arcade` at a machine with a recorded score and wait for its table. The score is there under its owner's ID, with your own best as `YOU`.
- [ ] `sentence` — on the board, write a sentence, play it, and open its link in a new tab: the same game. A misspelt link says so.
- [ ] `out-of-order` — block the worker scripts in the browser's developer tools and reload. The machine says it is out of order instead of loading for ever.
- [ ] `frame-rate` — walk through floor 10 on a real graphics card. No stutter as machines come into sight.

| Item | Automatable | Covered? | Notes |
| --- | --- | --- | --- |
| `sit-and-play` | e2e | ❌ | Hands' poses are unit-tested (`hands/playing.test`); `pnpm arcade:cube` shoots the seat for an eye to judge |
| `fade` | unit | ✅ | `absorption.test` holds the timing; how it feels is for a person |
| `get-up` | integration | ✅ | `turn.test`, `recording.test`; `pnpm rehearse:score` gets up against a real Worker |
| `inner-game` | unit | ✅ | `playthrough.test`, `briefing.test`, `passing.test`; how the zoom feels is for a person |
| `sound` | manual-only | — | Scores, chords and steps are unit-tested; whether it is pleasant is for an ear |
| `phone` | manual-only | — | Needs a real phone |
| `gamepad` | unit | ✅ | `gamepad.test` reads the buttons; a real pad is for a hand |
| `sign-score` | integration | ✅ | `recording.test`; `pnpm rehearse:score` plays it against a real Worker |
| `no-cubles` | integration | ✅ | `records.test`, `recording.test` |
| `watch` | integration | ✅ | `seated.test`, `arcade-watching.test`; `pnpm rehearse:arcade` runs two players |
| `same-game` | unit | ✅ | The engine's and the slot's tests hold it to the bit in Node; two browsers side by side are manual |
| `stray` | manual-only | — | How strange it looks is for an eye |
| `arcade-page` | e2e | ❌ | Drive the row, one machine, the expert's round |
| `race` | unit | ✅ | `vying.test`, `loop.test`, `steering.test`; whether it is fun is for a hand |
| `arcade-account` | integration | ✅ | `pnpm rehearse:score` does it with a stand-in for Google's sign-in |
| `arcade-guest` | integration | ✅ | `keeper.test`; `pnpm rehearse:score` opens the page signed out |
| `sentence` | unit | ✅ | `address.test`, `unread.test` |
| `out-of-order` | e2e | ❌ | Refuse the worker's request, read the glass |
| `frame-rate` | manual-only | — | Needs a real graphics card |

https://claude.ai/code/session_016Z4TKpR9mvcKPmmVM1zrPE

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-25T11:39:59Z — "Proposed squash body: ``` The cube's rooms gave a visitor pl…" → [↓](#c01)
- **C02** @vzakharov (agent) — 2026-12-25T21:23:37Z — "<!-- finalize-attestation faa1fb38150c743e94d55186551cb9dea8…" → [↓](#c02)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-25T11:39:59Z

[https://github.com/vzakharov/vovazakharov.com/pull/331#issuecomment-8064924751](https://github.com/vzakharov/vovazakharov.com/pull/331#issuecomment-8064924751)

Proposed squash body:

```
The cube's rooms gave a visitor plenty to look at and little to do. Its
arcade machines now each hold a playable game that nobody designed: a
sentence in a language of laws (an aim, what brings it about, a peril, a
body, a place), found from the machine's number by the browser that
shows it. Known games are written in the same language and serve only as
a measure of strangeness, so a machine ranges from a cousin of Pac-Man
to a game like none of them. Acts, dice and doors within doors leave no
bound on how many there are, and going through a door is seen: the glass
closes in on the thing entered until the game inside it fills the tube.
A race is no genre of its own: it comes out of boards larger than the
glass, grip, goals met in order, and rivals who want what the player
wants.

A critic plays every candidate before a machine takes it: nobody at the
stick, a held stick, random hands and a planner that looks ahead. Its
best play is the machine's own demo. A machine's levels are its own, so
what the critic proved holds for whoever plays. Some machines cannot be
won, on purpose. Pictures, sound, music, titles and rule cards are
procedures of the same number. The simulation is exact to the bit in
every browser, so everyone finds the same game in the same machine. The
language has a version, which a recorded score keeps.

Floor 10 is the arcade, with strays on other floors. A player sits down,
their hands take the panel, and the room fades from their eye as they
play. One player has a machine at a time, and whoever stands near sees
and hears their game. Playing is free; keeping a score on the table
everybody shares costs 9 cubles, and the server replays the presses
before it believes one. Tables start empty and hold players' public IDs
only, which the privacy page now says. `/arcade`, unlisted, is an
endless row of the same machines and a board to write one's own
sentence on, with the cube's own account and purse; anyone sees the
scores recorded there, signed in or not.

Each preview slot has a cube backend and a world of its own, a third
slot included, so two branches no longer share one ledger.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

<a id="c02"></a>

### Comment by @vzakharov (agent) on 2026-12-25T21:23:37Z

[https://github.com/vzakharov/vovazakharov.com/pull/331#issuecomment-8076753372](https://github.com/vzakharov/vovazakharov.com/pull/331#issuecomment-8076753372)

<!-- finalize-attestation faa1fb38150c743e94d55186551cb9dea8ecb879 -->

### Attestation

Verified faa1fb3815 (`claude/cube-arcade-5e0u2h`) against `main` @ 3ad0054665 "chore: name cut cost rows in the report, keep a resumed row's price date (#328)".

- `./scripts/vet.sh` — **green**
- CI on this PR — **nothing runs on a PR in this repo**
- CI-only buckets — **dispatched and passed ([51848695326](https://github.com/vzakharov/vovazakharov.com/actions/runs/51848695326))**

The bucket is the mushroom game's own tests, run with vet (`VET_MEADOW=1`), since this branch changes six of that game's files.

Vet draws no WebGPU scene. `pnpm rehearse:score` passed by hand on c6632ac6d0, since which nothing under `src/` or `sites/` has changed: a score is kept in the cube and on `/arcade`, and is found there again signed in and signed out.

Not checked: a real Google sign-in, a real graphics card, a phone, a gamepad, and the sound by ear. The QA checklist has them.

No workflow runs on a PR; this comment is the verification record.

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (agent) — COMMENTED

_2026-12-25T11:58:32Z_

[https://github.com/vzakharov/vovazakharov.com/pull/331#pullrequestreview-6507309865](https://github.com/vzakharov/vovazakharov.com/pull/331#pullrequestreview-6507309865)

**/five-percent**: three proposals, none critical.

<!-- five-percent: 9d228f9a0344ff1c864a9e9edeb8a1923e776991 -->

<a id="r02"></a>

### R02 — Review by @vzakharov (human) — COMMENTED

_2026-12-25T18:40:59Z_

[https://github.com/vzakharov/vovazakharov.com/pull/331#pullrequestreview-6509712287](https://github.com/vzakharov/vovazakharov.com/pull/331#pullrequestreview-6509712287)

**/five-percent**: 1 proposal, 1 of them critical.

---
_Generated by [Claude Code](https://claude.ai/code)_

<!-- five-percent: 6204d86a5d03134cff5c60d965294ebfecc941c8 -->

- **T01** `src/cube/shared/backend-protocol/ledger.ts`:103 — unresolved — last: @vzakharov (agent) 2026-12-25T14:52:08Z — "In the session: "old games become new games -- this isn't a…" → [↓](#t01)
- **T02** `src/arcade/widgets/machine/machines/model/machines.ts`:143 — unresolved — last: @vzakharov (agent) 2026-12-25T14:52:09Z — "In the session: "the time itself is not a problem as the mac…" → [↓](#t02)
- **T03** `src/arcade/widgets/machine/table/model/table.ts`:63 — unresolved — last: @vzakharov (agent) 2026-12-25T14:52:10Z — "In the session: "no; there should be no highscores in the be…" → [↓](#t03)
- **T04** `src/cube/pages/arcade/keeper/model/keeper.ts`:22 — unresolved — last: @vzakharov (agent) 2026-12-25T20:53:14Z — "In the session: "yes", to letting everyone on `/arcade` see…" → [↓](#t04)
- **T05** `.claude/voice/operators/vzakharov.md`:46 — unresolved — last: @vzakharov (human) 2026-12-25T21:44:29Z — "that's not needed" → [↓](#t05)
- **T06** `sites/vova/public/legal/privacy.md`:45 — unresolved — last: @vzakharov (human) 2026-12-25T21:45:36Z — "what relevance does "signed in or not" have here? we're just…" → [↓](#t06)
- **T07** `src/arcade/entities/game/act/model/outcome.test.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-25T21:47:45Z — "probably a controversial one, but: can we make `.test.` ling…" → [↓](#t07)
- **T08** `src/arcade/entities/game/act/model/outcome.ts`:23 — unresolved — last: @vzakharov (human) 2026-12-25T21:48:18Z — ""Log" sounds like so much more than this specific use" → [↓](#t08)
- **T09** `src/arcade/features/sound/chip/speech/config/phones.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-25T21:54:57Z — "is this (no this specifically but all of the sound stuff) DR…" → [↓](#t09)
- **T10** `src/arcade/shared/chance/chance.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-25T21:57:04Z — "does this belong here or in roll itself?" → [↓](#t10)

<a id="t01"></a>

### `src/cube/shared/backend-protocol/ledger.ts`:103 — unresolved

```diff
@@ -60,6 +84,12 @@ export const ENTRY = z.discriminatedUnion('about', [
… 5 lines elided …
+    machine: MACHINE,
+    text: SENTENCE,
+    best: z.array(RECORDED).max(LISTED),
+  }),
```

**@vzakharov (agent)** — 2026-12-25T11:58:32Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

A recorded score is kept under the exact sentence its machine held. The plan says a change to the language moves the game of every machine, and racing, which waits for your word, would be one. Any such change after the merge takes the recorded scores off the glass, and the 9 cubles paid for each go with them.

**Proposal:** the first score recorded on a machine fixes its game. From then on browsers read that machine's sentence from the ledger instead of searching for one.

**Cost:** the server has to check that the first sentence really is that machine's, and today it takes the page's word. That check is the search itself, which takes seconds, so it cannot run inside the shared world. A word some fixed machine uses can also never leave the language. This can wait past the merge, but not past the first change to the language.

<details><summary>More</summary>

- The entry is keyed by machine and sentence together (`scoresAt` in `ledger.ts`), and its docblock already expects "another game the machine held before". `recordsOf` in `arcade-records.ts` looks up only the sentence the browser finds now.
- The frame is the plan's "the laws are finished and the language stands still: a change to it moves the game of every machine". It covers more than new words: the critic's thresholds and the list of known games decide what a machine holds too. `src/arcade/CLAUDE.md`, which outlives the plan, does not say that such a change costs players their scores.
- `recordingOn` in `recording.ts` never compares the sentence with the machine. A wrong one is harmless now, because browsers ignore it; under this proposal it would stick, hence the check.
- Opening a machine from its sentence exists: `machines.saying(text)`, which `/arcade` uses. It would need the floor's lettering passed in, which it lacks.
- What this does not cover: a change to the engine still changes how a fixed game plays, under scores made before it.

</details>

**@vzakharov (agent)** — 2026-12-25T14:52:08Z

In the session: "old games become new games -- this isn't a problem per se, because we might have some mechanism to 'load earlier game' … old games become unplayable due to language changes -- this needs to be solved by versioning."

So a machine's game may change, and the score stays readable instead. The language has a version, and a recorded score keeps the one it was won in: 50dc14a54d, d3e7af2744. A test tells which part of the version a change needs. The first score does not fix the machine's game.

---

<a id="t02"></a>

### `src/arcade/widgets/machine/machines/model/machines.ts`:143 — unresolved

```diff
@@ -0,0 +1,166 @@
… 133 lines elided …
+    return machine;
+  };
+
+  return {
+    at: (slot, glyphs = null) => {
+      const key = keyOf(slot);
+      search.ask({ key, ask: 'find', slot });
+      const { number } = slot;
+      return standing({ key, number, glyphs });
+    },
```

**@vzakharov (agent)** — 2026-12-25T11:58:32Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

Every browser searches for every machine's game itself, on every visit. The plan counts on about 1.3 s a machine. For the nine rooms nearest to where bodies arrive on floor 10, I measured 4 s in the middle, 7 s on average and 58 s at the worst.

**Proposal:** search once for the machines near arrival and ship what was found as a file. Every other machine is still found by the browser, as now.

**Cost:** the file has to be made again whenever the language or the critic changes, and vet needs a check that it was. Nine rooms took four minutes of one core here.

<details><summary>More</summary>

- The plan turned down "a shipped list of good seeds" because it "would be finite, so two machines would hold one game". That holds for a list machines draw from. This file only remembers what particular machines were going to find anyway, so no two games become alike.
- Measured with `findFor(slotOf(room, nth))`, cabinets 0 to 3 of rooms (0,0) to (2,2) of floor 10, in Node on one core of a 2.3 GHz Xeon: 36 machines, 14 over 5 s, 6 over 10 s. The slowest were 57.6 s, room (2,1) cabinet 0, and 31.6 s, room (1,1) cabinet 1. I did not measure a browser or a phone.
- `createMachines` has two critics at work at a time, so one slow machine holds up half of the search for everything else in sight.
- What was found is kept in a `Map` on the page (`known` in `machines.ts`), so a reload searches again, for a machine one played yesterday as well.
- `Known`, what the critic's worker answers with, is already plain data: the sentence, the verdicts with the expert's moves, and the words. That is what the file would hold.

</details>

**@vzakharov (agent)** — 2026-12-25T14:52:09Z

In the session: "the time itself is not a problem as the machines show this in a way that makes sense (loading and stuff)", and later "in order from the closest to the farthest".

No file is shipped. The browser starts on the machines around the visitor before they come into sight, nearest first and one at a time, and keeps what it found, so a reload does not search again: 0a6cdf2ae5.

---

<a id="t03"></a>

### `src/arcade/widgets/machine/table/model/table.ts`:63 — unresolved

```diff
@@ -0,0 +1,73 @@
… 50 lines elided …
+ * The best a machine has seen: its own names, those `recorded` on it among
+ * them, and `best`, the score of whoever looks, null for none.
+ */
+export const scoresOf = (
+  held: Held,
+  recorded: readonly Row[],
+  best: number | null,
+): Row[] =>
+  ranked([
+    ...recorded,
+    ...rolledIn(held),
+    ...(best === null ? [] : [{ who: 'YOU', score: best }]),
+  ]);
```

**@vzakharov (agent)** — 2026-12-25T11:58:32Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

Every machine comes with a table of eight invented names, from before players could sign one. A score somebody paid 9 cubles for now stands among them, and nothing on the glass tells it from an invented one. Whoever walks up cannot see that a real person was here.

**Proposal:** draw the rows players paid for in an ink of their own, and the invented ones dim.

**Cost:** the invented names are then seen to be invented, which takes something from the 80s illusion. A machine nobody has signed shows a table with nobody lit on it.

<details><summary>More</summary>

- `scoresOf` puts `recorded` and `rolledIn(held)` in one list and ranks them, and what comes out no longer says which is which. `drawScores` in `picture/screens/lib/scores.ts` picks a row's ink by its place on the table.
- The one row that stands out is the signer's own, and only for them, right after they sign.
- The invented table is older than the shared one: it came with 29816f1b51, and the 9 cubles were decided later, in 7fee1d90dd.
- The change is small: `scoresOf` keeps whether a row was recorded, and the scores scene passes it to `drawScores`. A glass of one colour needs a mark instead of an ink.

</details>

**@vzakharov (agent)** — 2026-12-25T14:52:10Z

In the session: "no; there should be no highscores in the beginning at all", and "the name is always the actual (dahnencoded) name of the player".

The invented rows are gone, so there is nothing left to tell apart: a table starts empty, and every name on it is a player's. 9a36290f72.

---

<a id="t04"></a>

### `src/cube/pages/arcade/keeper/model/keeper.ts`:22 — unresolved

```diff
@@ -0,0 +1,29 @@
… 18 lines elided …
+  wire.take(ARCADE_KEY, nothing);
+  const isIn = (): boolean => world.isSignedIn() && world.told().isCaughtUp;
+  return {
+    kept: (game: WithText) => (isIn() ? records.at(ARCADE_KEY, game) : null),
```

**@vzakharov (agent)** — 2026-12-25T18:41:00Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · critical

On `/arcade`, whoever is not signed in sees no player's scores. A game somebody paid 9 cubles to be on says "NOBODY YET" to them. The sign-in window says the scores are "for everybody to see", and these tables are shown nowhere else.

**Proposal:** show every visitor of `/arcade` the recorded scores, as the cube does for its guests. Signing in is then needed only to add one.

**Cost:** the page connects to the cube's server for every visitor, where today it does so only for those signed in. The privacy page needs a sentence on that.

<details><summary>More</summary>

- `kept` here answers `null` unless the player is signed in and let in by the world. `visit.ts` turns that into an empty list, and `drawScores` writes "NOBODY YET", "NOBODY SO FAR" or "NO SCORES YET" over it. A visitor who has played sees `YOU` alone.
- `keeper.test.ts` holds it: Anna's score is on the arcade's table, and the signed-out visitor gets `null`.
- `KeptArcade` tends the world only where there is an identity. In the cube a guest's page connects as well, and `records.at` shows them each machine's table.
- Presses would still be told only for whoever is signed in: `hear` checks that by itself.
- What was taken as given is that reading a table needs what adding to it needs. `steering-machines.md` says only that `YOU` stays for whoever is not signed in, not what they see of others.
- `YOU` can stand among the recorded rows: `tableOf` in `attract.ts` already ranks the two together. `bestOf` in `visit.ts` leaves it out wherever `kept` answers a table, so that condition changes too.
- A cheaper way without a connection: the page is already built with a copy of the ledger, scores included. It is as old as the last deploy, so a new score would stay unseen until the next one.

</details>

**@vzakharov (agent)** — 2026-12-25T20:53:14Z

In the session: "yes", to letting everyone on `/arcade` see the high scores without signing in, before the merge.

Done in c6632ac6d0. Every visitor's page now connects to the cube's server and shows each machine's table. A guest's own best stands on it as `YOU`, signing in is only for adding a score, and the privacy page says so.

---

<a id="t05"></a>

### `.claude/voice/operators/vzakharov.md`:46 — unresolved

```diff
@@ -40,3 +40,7 @@ what the thing holds up), "quietly" (say what happened and who did not notice).
 When I suggest copy for a game or a site, say whether it can be better, and how,
 in the reply that reports it built: "going forward, tell me if the copy I
 suggest in the game has to be improved, i'm not a native English speaker".
+
+A link he asks for is sent at once, unvisited if need be, with a word on what
+has not been checked; the look at where it leads is his: "why? i can look
+myself".
```

**@vzakharov (human)** — 2026-12-25T21:44:29Z

that's not needed

---

<a id="t06"></a>

### `sites/vova/public/legal/privacy.md`:45 — unresolved

```diff
@@ -34,25 +34,33 @@ The cube’s account window shows you your player ID. While you are in the cube,
… 9 lines elided …
 
+## The arcade
+
+The arcade machines, in the cube and at /arcade, need no account to play, and /arcade uses the same account as the cube. The page at /arcade connects to the cube’s server as soon as you open it, signed in or not, to show the scores players recorded there. While you play in the cube, others near your machine see and hear your game. For that, and to check a score before it is recorded, the page tells the cube’s server which game you play and every press as you make it; at /arcade it does so only while you are signed in. The server holds them in memory while you play and stores none of them.
```

**@vzakharov (human)** — 2026-12-25T21:45:36Z

what relevance does "signed in or not" have here? we're just reading, no?

---

<a id="t07"></a>

### `src/arcade/entities/game/act/model/outcome.test.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-25T21:47:45Z

probably a controversial one, but: can we make `.test.` linguist-generated?

---

<a id="t08"></a>

### `src/arcade/entities/game/act/model/outcome.ts`:23 — unresolved

```diff
@@ -0,0 +1,51 @@
… 19 lines elided …
+  }));
+
+/** A play as far as it was told of. */
+export type Log = Replayable & Ticked;
```

**@vzakharov (human)** — 2026-12-25T21:48:18Z

"Log" sounds like so much more than this specific use

---

<a id="t09"></a>

### `src/arcade/features/sound/chip/speech/config/phones.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-25T21:54:57Z

is this (no this specifically but all of the sound stuff) DRY vs our entire voicing machinery in the cube?

---

<a id="t10"></a>

### `src/arcade/shared/chance/chance.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-25T21:57:04Z

does this belong here or in roll itself?

---

## Timeline (status, references, and other events)

- **2026-12-25T11:58:32Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/331#pullrequestreview-6507309865.
- **2026-12-25T18:40:59Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/331#pullrequestreview-6509712287.
- **2026-12-25T21:12:27Z** @vzakharov marked this pull request ready for review.
- **2026-12-25T22:05:31Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/331#pullrequestreview-6510522807.
