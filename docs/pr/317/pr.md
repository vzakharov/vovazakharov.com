# PR #317: feat(vova): TSIM demo as an app, and a paper on racing a spiking model

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/317
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/price-newest-opus-w92ui0
- **Draft:** yes
- **Merged:** _not merged_
- **Created:** 2026-12-22T15:23:16Z
- **Updated:** 2026-12-23T05:41:45Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 7

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (the export committed at 55f1b4a). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T02** `.claude/skills/tend-prose/SKILL.md`:220 — unresolved — last: @vzakharov (human) 2026-12-23T05:33:02Z — "ironically, this line is a victim of the same curse" → [↓](#t02)
- **T03** `research/spiking-race/sections/0-abstract.tex`:10 — unresolved — last: @vzakharov (human) 2026-12-23T05:36:38Z — ""get in a racer's way" is too vague (collisions slow down th…" → [↓](#t03)
- **T04** `research/spiking-race/sections/1-introduction.tex`:4 — unresolved — last: @vzakharov (human) 2026-12-23T05:37:23Z — "and, unlike usual spikes, you choose where to go next" → [↓](#t04)
- **T05** `research/spiking-race/sections/1-introduction.tex`:7 — unresolved — last: @vzakharov (human) 2026-12-23T05:37:43Z — "", and it is right" is needless editorialism" → [↓](#t05)
- **T06** `research/spiking-race/sections/1-introduction.tex`:16 — unresolved — last: @vzakharov (human) 2026-12-23T05:38:14Z — ""mostly without meaning to" is a bit vague" → [↓](#t06)
- **T07** `research/spiking-race/sections/1-introduction.tex`:33 — unresolved — last: @vzakharov (human) 2026-12-23T05:40:08Z — "made-up network that <...> (shortly describe how it "emulate…" → [↓](#t07)
- **R02** review by @vzakharov (human) — 2026-12-23T04:03:41Z → [↓](#r02)

---

## Body

## Summary

| | Before (`main` today) | After |
| --- | --- | --- |
| **The game** | Nothing on the site. TSIM is one hand-written HTML file, seen only in a private artifact and on a preview slot, with no tests. | A page at [`/tsim-demo`](https://vovazakharov.com/tsim-demo), built as the `tsim-demo` app like the site's other games, with its rules tested. It plays by the toy's rules on a newly drawn net. `/tsim/` forwards to it, so the preview link already shared keeps working. |
| **Chance in the game** | `Math.random`, and traffic that depends on the player's frame rate and screen, so no two screens show the same spikes. | Every draw goes through `roll`, and a race moves in fixed ticks. The race's number and the moves made in it give the same spikes on every screen, so a multiplayer server would send moves and never spikes. |
| **Its look** | Night colors only, unreadable in print. | A second palette, `paper`, in light and dark. `pnpm shoot:tsim` plays named races to a chosen moment and saves them as the paper's screenshots. |
| **What the game rests on** | Claims in a chat, measured by throwaway scripts, most with no saved result. | A paper at [`/papers/spiking-race`](https://vovazakharov.com/papers/spiking-race), built on the idea the game started from: playing changes a network's weights while the network resists, and a player is an intruder in it. It measures how traffic runs through a spiking Gemma 3 270M, how many extra spikes change its next word, and what is left of its writing after hundreds of runs that each teach it something. In the simulations, as in the game, a run's winner picks the next word. The code and every run's result are under `research/spiking-race/`, with the transcripts of both sessions. |
| **Rerunning the experiments** | One machine's cores, about half an hour for the racing ones. | A `Research runs` workflow spreads them over CI runners, five minutes for the racing ones, and `run_all.py` reruns chosen scripts and gathers the rows. |
| **Prose that assumes the chat** | `/tend-prose` had no name for a text that expects its reader to have sat through the conversation behind it. | The durability lens names it, the curse of knowledge, and has a reader with no history check outward-facing pieces. |
| **A question taken as an order** | Nothing told an agent that a question asks for no change. | `/justasking` does: answer, and change nothing. |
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
- [ ] `stranger` — someone who saw none of the conversation reads the paper's abstract and introduction and can say what the game is, what a player is and how the network resists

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
| `stranger` | manual-only | — | An agent with no history read it once and its points were fixed; a person has not read the result |

https://claude.ai/code/session_01DaohkCPCUa3VCMnPoruUmb

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-22T17:21:56Z — "Proposed squash body: ``` TSIM ("There's something inside me…" → [↓](#c01)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-22T17:21:56Z

[https://github.com/vzakharov/vovazakharov.com/pull/317#issuecomment-7960597100](https://github.com/vzakharov/vovazakharov.com/pull/317#issuecomment-7960597100)

Proposed squash body:

```
TSIM ("There's something inside me") is a game in which players are
intruders, extra spikes racing through a spiking copy of a small
language model: the first across decides its next word, and playing
changes its weights while the network resists. Until now it was one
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
aimless intruders hardly harms the model it keeps teaching, while one
team that aims ruins it, and the damage follows how busy a route has
become.
In the demo, following the crowd still pays, which the paper reports as
a flaw. The conversations it all came out of are published beside it.

A second paper is what makes the first one's preamble, plot style and
table code shared, under research/shared. A figure can now set a
screenshot in both color schemes, and vet checks every paper's tables
against its log. A Research runs workflow spreads the experiments over
CI runners. /tend-prose now names the curse of knowledge, prose written
for someone who sat through the chat, and has a reader with no history
check what goes outside. /justasking marks a question as asking for no
change.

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

<a id="r02"></a>

### R02 — Review by @vzakharov (human) — COMMENTED

_2026-12-23T04:03:41Z_

[https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6473006848](https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6473006848)

**/five-percent**: 1 proposal, 0 critical.

---
_Generated by [Claude Code](https://claude.ai/code)_

<!-- five-percent: 2e33f910b57ac77500ad7b781dec9700f299e557 -->

_7 resolved threads omitted; re-run with `--include-resolved` to export them._

- **T01** `research/spiking-race/sections/4-setup.tex`:46 — unresolved — last: @vzakharov (agent) 2026-12-23T04:03:41Z — "<!-- five-percent proposal · an answer here is scored by .cl…" → [↓](#t01)
- **T02** `.claude/skills/tend-prose/SKILL.md`:220 — unresolved — last: @vzakharov (human) 2026-12-23T05:33:02Z — "ironically, this line is a victim of the same curse" → [↓](#t02)
- **T03** `research/spiking-race/sections/0-abstract.tex`:10 — unresolved — last: @vzakharov (human) 2026-12-23T05:36:38Z — ""get in a racer's way" is too vague (collisions slow down th…" → [↓](#t03)
- **T04** `research/spiking-race/sections/1-introduction.tex`:4 — unresolved — last: @vzakharov (human) 2026-12-23T05:37:23Z — "and, unlike usual spikes, you choose where to go next" → [↓](#t04)
- **T05** `research/spiking-race/sections/1-introduction.tex`:7 — unresolved — last: @vzakharov (human) 2026-12-23T05:37:43Z — "", and it is right" is needless editorialism" → [↓](#t05)
- **T06** `research/spiking-race/sections/1-introduction.tex`:16 — unresolved — last: @vzakharov (human) 2026-12-23T05:38:14Z — ""mostly without meaning to" is a bit vague" → [↓](#t06)
- **T07** `research/spiking-race/sections/1-introduction.tex`:33 — unresolved — last: @vzakharov (human) 2026-12-23T05:40:08Z — "made-up network that <...> (shortly describe how it "emulate…" → [↓](#t07)

<a id="t01"></a>

### `research/spiking-race/sections/4-setup.tex`:46 — unresolved

```diff
@@ -0,0 +1,86 @@
… 40 lines elided …
+In the model, the neurons a racer passes are its MLP neurons, which we call
+\emph{gates}, one per layer. A racer's push is a small extra charge at a gate. It
+tips a gate that was close to sending one more spike, plus or minus, and does
+nothing to one that was not. The experiments leave out the finish: where the game
+lets the winner pick the next word, they add the model's likeliest one, worked
+out with the racers' pushes counted in. We simulate three kinds of push.
```

**@vzakharov (agent)** — 2026-12-23T04:03:41Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

The paper now says that the winner picks the next word, but the simulations never let one. Every run adds the model's likeliest word, with the racers' pushes counted in. So "a crowd barely harms the model" was measured on sentences that no winner chose.

**Proposal: let the simulated winner pick.** Each run would add one of the few likeliest words, drawn by their chances, as if the winner had arrived there. Then run the crowd's racing runs again.

Cost: fifteen runs have to be repeated. The crowd's table rows and curve change, and the claim that a crowd does little harm may change with them. The team and route results stay.

<details><summary>More</summary>

- `research/spiking-race/code/wear.py` adds `last(x)[0].argmax()` after applying the pushes, for every kind of teacher.
- Section 4 says the experiments leave out the finish, and Limitations says "a winner in the game may well pick another". 1e1c28b63 changed the text only.
- Section 3 describes the finish as a choice among the few words the model finds likeliest, so a simulated pick has a ready definition.
- The fifteen runs are everyone, podium, winner and scatter at learning rate 0.3, and everyone at 0.1, with three seeds each.

</details>

---

<a id="t02"></a>

### `.claude/skills/tend-prose/SKILL.md`:220 — unresolved

```diff
@@ -203,16 +203,29 @@ state of the code — the state before the branch, or a step inside it. Tells:
… 17 lines elided …
+that assumes its reader sat through it.** Tells:
+
+- A term used before it is introduced, or one coined in the chat.
+- A verdict missing its object — "protecting the model", from what?
```

**@vzakharov (human)** — 2026-12-23T05:33:02Z

ironically, this line is a victim of the same curse

---

<a id="t03"></a>

### `research/spiking-race/sections/0-abstract.tex`:10 — unresolved

```diff
@@ -1,19 +1,25 @@
… 22 lines elided …
+  model's layers, and the first across picks the next word of a sentence that
+  starts ``There's something inside me''. Every finished run then changes the
+  weights of the neurons it passed, so that the model leans that way more
+  readily. What pushes back is the model's own traffic: its spikes get in a
+  racer's way, and a route used again and again grows crowded. We test in
```

**@vzakharov (human)** — 2026-12-23T05:36:38Z

"get in a racer's way" is too vague (collisions slow down the racer)

---

<a id="t04"></a>

### `research/spiking-race/sections/1-introduction.tex`:4 — unresolved

```diff
@@ -1,47 +1,64 @@
… 3 lines elided …
-are one extra spike in somebody's brain, moving at speed, with everyone else's
-spikes in your way. If you reach the far side first, the brain says the word you
-came out at. It opens with ``There's something inside me,'' and it is right.
+are an intruder in somebody's brain: one extra spike, one of the short pulses
```

**@vzakharov (human)** — 2026-12-23T05:37:23Z

and, unlike usual spikes, you choose where to go next

---

<a id="t05"></a>

### `research/spiking-race/sections/1-introduction.tex`:7 — unresolved

```diff
@@ -1,47 +1,64 @@
… 6 lines elided …
+are an intruder in somebody's brain: one extra spike, one of the short pulses
+that neurons send each other, racing through with the brain's own spikes in your
+way. Get to the far side first, and the brain says the word you arrived at. The
+sentence you are writing starts ``There's something inside me'', and it is right.
```

**@vzakharov (human)** — 2026-12-23T05:37:43Z

", and it is right" is needless editorialism

---

<a id="t06"></a>

### `research/spiking-race/sections/1-introduction.tex`:16 — unresolved

```diff
@@ -1,47 +1,64 @@
… 22 lines elided …
+top comes a guess at which word comes next. We convert one so that its neurons
+signal in spikes. In the game, players race through it, from the first layer to
+the last, once for every word. What each of them wants is to be first, so together
+they write its sentences, mostly without meaning to. Every finished run also
```

**@vzakharov (human)** — 2026-12-23T05:38:14Z

"mostly without meaning to" is a bit vague

---

<a id="t07"></a>

### `research/spiking-race/sections/1-introduction.tex`:33 — unresolved

```diff
@@ -1,47 +1,64 @@
… 47 lines elided …
+writing sensibly while racers change its weights? We test them in simulation on
+Gemma 3 270M. We also describe the rules of the game and offer a
+\href{https://vovazakharov.com/tsim-demo}{browser demo}, which runs on a small
+made-up network rather than on the model. Six findings stand out.
```

**@vzakharov (human)** — 2026-12-23T05:40:08Z

made-up network that <...> (shortly describe how it "emulates" a real one)

---

## Timeline (status, references, and other events)

- **2026-12-22T17:15:35Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6464874707.
- **2026-12-23T03:36:08Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6472670225.
- **2026-12-23T04:03:41Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6473006848.
- **2026-12-23T05:41:45Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6473816422.
