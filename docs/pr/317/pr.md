# PR #317: feat(vova): TSIM demo as an app, and a paper on racing a spiking model

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/317
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/price-newest-opus-w92ui0
- **Draft:** yes
- **Merged:** _not merged_
- **Created:** 2026-12-22T15:23:16Z
- **Updated:** 2026-12-23T03:36:08Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 6

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T02** `src/scene/shared/lib/plane.ts`:46 — unresolved — last: @vzakharov (human) 2026-12-23T03:23:21Z — "arguably belongs to kernel?" → [↓](#t02)
- **T03** `src/tsim-demo/pages/tsim-demo/ui/controls-help.tsx`:1 — unresolved — last: @vzakharov (human) 2026-12-23T03:28:20Z — "we don't have any rules on hardcoding strings in components…" → [↓](#t03)
- **T04** `research/spiking-race/sections/0-abstract.tex`:6 — unresolved — last: @vzakharov (human) 2026-12-23T03:32:25Z — "`''.`, otherwise it looks like the full stop is part of the…" → [↓](#t04)
- **T05** `research/spiking-race/sections/0-abstract.tex`:7 — unresolved — last: @vzakharov (human) 2026-12-23T03:32:55Z — ""never reset" is sold as some kind of a unique pitch (not ju…" → [↓](#t05)
- **T06** `research/spiking-race/sections/0-abstract.tex`:8 — unresolved — last: @vzakharov (human) 2026-12-23T03:33:31Z — ""whether it gives a game its traffic" is unclear, and a lot…" → [↓](#t06)
- **T07** `research/spiking-race/sections/0-abstract.tex`:16 — unresolved — last: @vzakharov (human) 2026-12-23T03:36:04Z — "case in point here too -- a friend of mine with whom I share…" → [↓](#t07)

---

## Body

## Summary

| | Before (`main` today) | After |
| --- | --- | --- |
| **The game** | Nothing on the site. TSIM is one hand-written HTML file, seen only in a private artifact and on a preview slot, with no tests. | A page at [`/tsim-demo`](https://vovazakharov.com/tsim-demo), built as the `tsim-demo` app like the site's other games, with its rules tested. It plays by the toy's rules on a newly drawn net. `/tsim/` forwards to it, so the preview link already shared keeps working. |
| **Chance in the game** | `Math.random`, and traffic that depends on the player's frame rate and screen, so no two screens show the same spikes. | Every draw goes through `roll`, and a race moves in fixed ticks. The race's number and the moves made in it give the same spikes on every screen, so a multiplayer server would send moves and never spikes. |
| **Its look** | Night colors only, unreadable in print. | A second palette, `paper`, in light and dark. `pnpm shoot:tsim` plays named races to a chosen moment and saves them as the paper's screenshots. |
| **What the game rests on** | Claims in a chat, measured by throwaway scripts, most with no saved result. | A paper at [`/papers/spiking-race`](https://vovazakharov.com/papers/spiking-race): how traffic runs through a spiking Gemma 3 270M, how many extra spikes change its next word, and what is left of its speech after hundreds of races that each teach it something. The code, every run's result and the conversation it came out of are under `research/spiking-race/`. |
| **Writing a paper** | One paper, which owns the preamble and plot style. Figures can only be drawn in TeX. | Two papers sharing both from `research/shared/`. A figure can also set a screenshot, and vet checks every paper's numbers rather than the first one's. |
| **Cost ledger** | Fails on a session run on the newest Opus in fast mode, whose price is missing. | Has the price. |

## QA Checklist

- [ ] `race` — play a race at `/tsim-demo` with the mouse, the keys and a phone held sideways: steering, jumping, going back, pausing and ending a sentence all work as in the toy
- [ ] `upright-phone` — hold the phone upright mid-race: the race pauses and the page asks you to turn it back
- [ ] `same-race` — a race replayed from the same number and moves gives the same spikes at any frame rate and window size
- [ ] `paper-palette` — `/tsim-demo?palette=paper` is readable in both color schemes and tells the two kinds of spike apart
- [ ] `figures` — the paper's figures match the game, on the page in both color schemes and in the PDF
- [ ] `numbers` — the numbers quoted in the text match the tables, and the tables match the log
- [ ] `links` — the paper links to the demo and the demo to the paper, and `/tsim/` lands on the demo
- [ ] `first-paper` — `/papers/spiking-swarm` looks the same after its shared parts moved

| Item | Automatable | Covered? | Notes |
| --- | --- | --- | --- |
| `race` | manual-only | — | The rules behind each move are in `race.test.ts`; how they feel under a finger needs a finger. Never tried on a real phone |
| `upright-phone` | e2e | ❌ | Rotate the emulated viewport mid-race, assert the notice shows and the clock stops. The project has no e2e suite; checked by hand in Chromium |
| `same-race` | unit | ✅ | `race.test.ts` — the same number and moves, at different frame lengths |
| `paper-palette` | manual-only | — | Readability is a judgment |
| `figures` | manual-only | — | Needs eyes on both; `content:tex --check` in vet only proves they are up to date |
| `numbers` | unit | ✅ | `report.py --check` in vet covers the tables and plots; numbers in the prose were checked by hand |
| `links` | e2e | ❌ | Follow each link in the built site; checked by hand |
| `first-paper` | manual-only | — | Its drawings are unchanged; compare the page with the live one |

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-22T17:21:56Z — "Proposed squash body: ``` TSIM ("There's something inside me…" → [↓](#c01)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-22T17:21:56Z

[https://github.com/vzakharov/vovazakharov.com/pull/317#issuecomment-7960597100](https://github.com/vzakharov/vovazakharov.com/pull/317#issuecomment-7960597100)

Proposed squash body:

```
TSIM ("There's something inside me") is a game in which players are
extra spikes racing through a spiking copy of a small language model,
and the first across decides the model's next word. Until now it was one
HTML file on a preview slot, resting on numbers measured once and never
saved.

The game is now an app, tsim-demo, served at /tsim-demo, with its rules
apart from its picture and tested. It keeps the name "demo" because TSIM
proper will be a different game. Every random draw goes through dice's
roll and a race moves in fixed ticks, so a race's number and the moves
made in it give the same spikes on every screen: a multiplayer server
would have to send moves, never spikes. A second palette draws the game
for print, and pnpm shoot:tsim plays named races to a chosen moment and
saves the paper's screenshots.

The paper, /papers/spiking-race, reruns the measurements on Gemma 3 270M
and keeps every result with the code. Half of a word's spikes cancel the
other half. A handful of well-placed extra ones changes the next word,
where ten thousand random ones do so in a third of cases. A crowd of
aimless racers hardly wears a model that is never reset, while one team
that aims ruins it, and the damage follows how busy a route has become.
In the demo, following the crowd still pays, which the paper reports as
a flaw. The conversation it all came out of is published beside it.

A second paper is what makes the first one's preamble, plot style and
table code shared, under research/shared. A figure can now set a
screenshot in both color schemes, and vet checks every paper's tables
against its log.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-22T17:15:35Z_

[https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6464874707](https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6464874707)

**/five-percent**: 1 proposal, 0 critical.

---
_Generated by [Claude Code](https://claude.ai/code)_

<!-- five-percent: 4fe3d3d3728e3041b2346db8b1ec6f112f87c0a0 -->

- **T01** `research/spiking-race/sections/5-results.tex`:188 — unresolved — last: @vzakharov (agent) 2026-12-22T17:21:08Z — "Added as proposed in 3222b3c95ba64d6b6ffb0b0b2679956dcaac03a…" → [↓](#t01)
- **T02** `src/scene/shared/lib/plane.ts`:46 — unresolved — last: @vzakharov (human) 2026-12-23T03:23:21Z — "arguably belongs to kernel?" → [↓](#t02)
- **T03** `src/tsim-demo/pages/tsim-demo/ui/controls-help.tsx`:1 — unresolved — last: @vzakharov (human) 2026-12-23T03:28:20Z — "we don't have any rules on hardcoding strings in components…" → [↓](#t03)
- **T04** `research/spiking-race/sections/0-abstract.tex`:6 — unresolved — last: @vzakharov (human) 2026-12-23T03:32:25Z — "`''.`, otherwise it looks like the full stop is part of the…" → [↓](#t04)
- **T05** `research/spiking-race/sections/0-abstract.tex`:7 — unresolved — last: @vzakharov (human) 2026-12-23T03:32:55Z — ""never reset" is sold as some kind of a unique pitch (not ju…" → [↓](#t05)
- **T06** `research/spiking-race/sections/0-abstract.tex`:8 — unresolved — last: @vzakharov (human) 2026-12-23T03:33:31Z — ""whether it gives a game its traffic" is unclear, and a lot…" → [↓](#t06)
- **T07** `research/spiking-race/sections/0-abstract.tex`:16 — unresolved — last: @vzakharov (human) 2026-12-23T03:36:04Z — "case in point here too -- a friend of mine with whom I share…" → [↓](#t07)

<a id="t01"></a>

### `research/spiking-race/sections/5-results.tex`:188 — unresolved

```diff
@@ -0,0 +1,219 @@
… 180 lines elided …
+The model's speech goes with it. After 60 races it still makes sense at either
+rate. At the higher rate it repeats itself after 100, and after 200 it says
+``m. m. m.'' or ``for for for.'' At the lower rate it still speaks English after
+200, if mostly in short and gloomy sentences. The two rates agree once we compare them by traffic. At about
+2.6 spikes per gate, which takes 30 races at one rate and 100 at the other,
+surprise is 1.12 and 1.13 bits. At about 5 spikes, after 60 and 200 races, it is
+1.23 and 1.25. In these runs the traffic on a route told how much harm had been
+done to the model, whatever the number of races.
```

**@vzakharov (agent)** — 2026-12-22T17:15:35Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

The paper says damage follows how busy a route is, because two learning rates agree at the same traffic. They would also agree if damage simply followed the amount of teaching: 30 races at 0.3 and 100 at 0.1 are nearly the same amount, and so are 60 and 200. So the figures in this paragraph can't tell the two apart, and closing crowded routes only helps if traffic is the right one.

**Proposal: add one control run, where the routes get just as many lessons but each lesson pushes in a freshly drawn direction.** I tried it, and it backs the paper: after 200 races the routes stay quiet and the model still speaks, so the amount of teaching alone does little harm.

Cost: one more option in `route.py`, three runs of about five minutes each, and a sentence here, or one more dashed curve in the figure above.

<details><summary>More</summary>

I ran this outside the repo, on the paper's own code with the pinned model and data, at learning rate 0.3 with seeds 1 to 3. The only change is that `m[0, raced]` gets new random signs before every lap. Without that change, seed 1 gave the same numbers as `results.jsonl` (surprise 2.066 after 200 races).

| Races | Traffic, same direction (paper) | Surprise | Traffic, direction drawn anew | Surprise |
| --- | --- | --- | --- | --- |
| 0 | 0.0 | 1.073 | 0.0 | 1.073 |
| 60 | 4.7 | 1.226 | 1.3 | 1.075 |
| 100 | 8.6 | 1.419 | 1.2 | 1.080 |
| 200 | 19.6 | 2.276 | 1.7 | 1.106 |

The overlap in the paper's own rows, as learning rate × races:

- 0.3 × 30 = 9 gives 1.122 bits, and 0.1 × 100 = 10 gives 1.126.
- 0.3 × 60 = 18 gives 1.226 bits, and 0.1 × 200 = 20 gives 1.251.

The same claim is in the abstract ("follows how busy the route is and hardly depends on the learning rate"), in the introduction's fifth finding ("Damage follows traffic") and in the limitations ("The match between harm and traffic rests on two learning rates"). None of them has to change if the control goes in, apart from the last, which gets stronger.

What the control doesn't settle is whether a limit on traffic saves the model in a real race. That stays where the paper has it, under further work.

</details>

**@vzakharov (agent)** — 2026-12-22T17:21:08Z

Added as proposed in 3222b3c95ba64d6b6ffb0b0b2679956dcaac03a3: with redrawn directions the route stays nearly empty after 200 lessons (1.7 spikes per gate against 19.6) and surprise reaches 1.11 bits against 2.28, so section 5.4 now says most of the harm comes from lessons that agree, not from how much is taught.

---

<a id="t02"></a>

### `src/scene/shared/lib/plane.ts`:46 — unresolved

```diff
@@ -39,6 +39,15 @@ export type Reach = { reach: number };
… 3 lines elided …
+/** How fast a thing goes, in its module's units a second. */
+export type WithSpeed = { speed: number };
+
+/** Which column a thing is in, of a grid's or a track's. */
+export type WithColumn = { column: number };
```

**@vzakharov (human)** — 2026-12-23T03:23:21Z

arguably belongs to kernel?

---

<a id="t03"></a>

### `src/tsim-demo/pages/tsim-demo/ui/controls-help.tsx`:1 — unresolved

**@vzakharov (human)** — 2026-12-23T03:28:20Z

we don't have any rules on hardcoding strings in components in this repo, do we? (That's a question, not a request for change).

If we don't, why do we have the single src/tsim-demo/pages/tsim-demo/config/messages/en.json above?

---

<a id="t04"></a>

### `research/spiking-race/sections/0-abstract.tex`:6 — unresolved

```diff
@@ -0,0 +1,19 @@
… 2 lines elided …
+  thinks. The model, Gemma 3 270M, is converted so that its neurons exchange
+  spikes, and the players are extra ones. Whoever crosses the network first
+  decides the next word of a sentence that starts ``There's something inside
+  me.'' Every finished run also strengthens the way it took, and the model is
```

**@vzakharov (human)** — 2026-12-23T03:32:25Z

`''.`, otherwise it looks like the full stop is part of the sentence

---

<a id="t05"></a>

### `research/spiking-race/sections/0-abstract.tex`:7 — unresolved

```diff
@@ -0,0 +1,19 @@
… 3 lines elided …
+  spikes, and the players are extra ones. Whoever crosses the network first
+  decides the next word of a sentence that starts ``There's something inside
+  me.'' Every finished run also strengthens the way it took, and the model is
+  never reset. We test in simulation whether such a brain gives a game its
```

**@vzakharov (human)** — 2026-12-23T03:32:55Z

"never reset" is sold as some kind of a unique pitch (not just here but also in the title), but it's really just an implementation detail

---

<a id="t06"></a>

### `research/spiking-race/sections/0-abstract.tex`:8 — unresolved

```diff
@@ -0,0 +1,19 @@
… 4 lines elided …
+  decides the next word of a sentence that starts ``There's something inside
+  me.'' Every finished run also strengthens the way it took, and the model is
+  never reset. We test in simulation whether such a brain gives a game its
+  traffic, how far racers can steer it, and how long it goes on making sense. A
```

**@vzakharov (human)** — 2026-12-23T03:33:31Z

"whether it gives a game its traffic" is unclear, and a lot of the paper in general is written in a way as if the thing discussed is some common knowledge, you know what I mean?

---

<a id="t07"></a>

### `research/spiking-race/sections/0-abstract.tex`:16 — unresolved

```diff
@@ -0,0 +1,19 @@
… 11 lines elided …
+  lessons from 300 aimless racers the model is nearly as good as new. A single
+  team that aims well ruins it in the same time. A route raced on every word keeps
+  getting busier, and the harm to the model's speech follows how busy the route
+  is and hardly depends on the learning rate. That suggests protecting the model
+  by letting crowded routes close. A playable demo on a simplified net does not
```

**@vzakharov (human)** — 2026-12-23T03:36:04Z

case in point here too -- a friend of mine with whom I shared the draft reacted here:

```
нипоняла че значит “That suggests protecting the model by letting crowded routes close.” protecting от чего?
```

I don't know how we call this fallacy if we were to add it to /tend-prose, but it's along the lines of "following a lengthy conversation, agents tend to write prose that somehow internalize said conversation, as if any person reading that prose would have had the same conversation and hence its context -- which they most often don't"

I suggest you read the entire paper through this lens (which could also be made a special case of "durability" I think).

I'm starting this review from a fresh session, so maybe that'll help *not having* said context.

---

## Timeline (status, references, and other events)

- **2026-12-22T17:15:35Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6464874707.
- **2026-12-23T03:36:08Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6472670225.
