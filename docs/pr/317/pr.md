# PR #317: feat(vova): TSIM demo as an app, and a paper on racing a spiking model

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/317
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/price-newest-opus-w92ui0
- **Draft:** yes
- **Merged:** _not merged_
- **Created:** 2026-12-22T15:23:16Z
- **Updated:** 2026-12-23T11:41:13Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 2

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T02** `research/spiking-race/sections/0-abstract.tex`:12 — unresolved — last: @vzakharov (human) 2026-12-23T11:25:41Z — "r12 gone rogue" → [↓](#t02)
- **T03** `research/spiking-race/sections/6-discussion.tex`:28 — unresolved — last: @vzakharov (human) 2026-12-23T11:27:44Z — "here too -- make an overall check" → [↓](#t03)

---

## Body

## Summary

| | Before (`main` today) | After |
| --- | --- | --- |
| **The game** | Nothing on the site. TSIM is one hand-written HTML file, seen only in a private artifact and on a preview slot, with no tests. | A page at [`/tsim-demo`](https://vovazakharov.com/tsim-demo), built as the `tsim-demo` app like the site's other games, with its rules tested. It plays by the toy's rules, on a newly drawn net, except for waiting (next row). `/tsim/` forwards to it, so the preview link already shared keeps working. |
| **Waiting at a neuron** | In the toy, until the neuron fires, however long that takes, with ← or a tap to ride back and pick another way. | The time you wait counts towards the ring too, for you alone, drawn as a dotted arc, so at normal speed no wait passes five and a half seconds. The neuron fires no sooner for it. Riding back is gone, and ← only slows you down. |
| **Chance in the game** | `Math.random`, and traffic that depends on the player's frame rate and screen, so no two screens show the same spikes. | Every draw goes through `roll`, and a race moves in fixed ticks. The race's number and the moves made in it give the same spikes on every screen, so a multiplayer server would send moves and never spikes. |
| **Its look** | Night colors only, unreadable in print. | A second palette, `paper`, in light and dark. `pnpm shoot:tsim` plays named races to a chosen moment and saves them as the paper's screenshots. |
| **What the game rests on** | Claims in a chat, measured by throwaway scripts, most with no saved result. | A paper at [`/papers/spiking-race`](https://vovazakharov.com/papers/spiking-race), built on the idea the game started from: playing changes a network's weights while the network resists, and a player is an intruder in it. It measures how traffic runs through a spiking Gemma 3 270M, how many extra spikes change its next word, and what is left of its writing after hundreds of runs that each teach it something. In the simulations, as in the game, a run's winner picks the next word. The code and every run's result are under `research/spiking-race/`, with the transcripts of both sessions. |
| **Rerunning the experiments** | One machine's cores, about half an hour for the racing ones. | A `Research runs` workflow spreads them over CI runners, five minutes for the racing ones, and `run_all.py` reruns chosen scripts and gathers the rows. |
| **The game as an Artifact** | The hand-written file, kept by hand beside whatever the game became. | `pnpm artifact:tsim` packs the demo page into one file from the same source, with its title and description; only the fonts, the CSS modules and the mounting are done differently. |
| **Prose that assumes the chat** | `/tend-prose` had no name for a text that expects its reader to have sat through the conversation behind it. | The durability lens names it, the curse of knowledge, and has a reader with no history check outward-facing pieces. |
| **A question taken as an order** | Nothing told an agent that a question asks for no change. | `/justasking` does: answer, and change nothing. |
| **Writing a paper** | One paper, which owns the preamble and plot style. Figures can only be drawn in TeX. | Two papers sharing both from `research/shared/`. A figure can also set a screenshot, and vet checks every paper's numbers rather than the first one's. |
| **Cost ledger** | Fails on a session run on the newest Opus in fast mode, whose price is missing. | Has the price. |

## QA Checklist

- [ ] `race` — play a race at `/tsim-demo` with the mouse, the keys and a phone held sideways: steering, jumping, pausing and ending a sentence all work as in the toy, and a neuron no spike reaches lets you go once the dotted arc meets the charge
- [ ] `upright-phone` — hold the phone upright mid-race: the race pauses and the page asks you to turn it back
- [ ] `same-race` — a race replayed from the same number and moves gives the same spikes at any frame rate and window size
- [ ] `artifact` — the Artifact built by `pnpm artifact:tsim` opens in Claude and a race plays, with its fonts and the link to the paper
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
| `artifact` | manual-only | — | Played in headless Chromium, the local file and a copy under a sandbox policy; not opened inside Claude |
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
- **C02** @vzakharov (agent) — 2026-12-23T08:13:34Z — "<!-- finalize-attestation revoked --> ### Attestation — revo…" → [↓](#c02)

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
saves the paper's screenshots. It plays as the old file did, but a
neuron now lets a waiting racer go within five and a half seconds,
without gaining any charge, and riding back is gone. pnpm artifact:tsim
packs the demo into one page for an Artifact.

The paper, /papers/spiking-race, reruns the measurements on Gemma 3 270M
and keeps every result with the code. Half of a word's spikes cancel the
other half. A handful of well-placed extra ones changes the next word,
where ten thousand random ones do so in a third of cases. A crowd of
aimless intruders hardly harms the model it keeps teaching, while one
team that aims ruins it, and the damage follows how busy a route has
become. In the demo, following the crowd still pays, which the paper
reports as a flaw. The conversations it all came out of are published
beside it.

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

<a id="c02"></a>

### Comment by @vzakharov (agent) on 2026-12-23T08:13:34Z

[https://github.com/vzakharov/vovazakharov.com/pull/317#issuecomment-7985073609](https://github.com/vzakharov/vovazakharov.com/pull/317#issuecomment-7985073609)

<!-- finalize-attestation revoked -->

### Attestation — revoked

Revoked on 2026-12-23 at the operator's request: the branch goes back to work, to make a busy route close to racers. The earlier verification of d031a7750 no longer stands for this branch.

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

<a id="r03"></a>

### R03 — Review by @vzakharov (human) — COMMENTED

_2026-12-23T07:37:35Z_

[https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6475143287](https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6475143287)

**/five-percent**: 1 proposal, 0 critical.

---
_Generated by [Claude Code](https://claude.ai/code)_

<!-- five-percent: 5536d875d3cd90260198113e50a186aaded80fc9 -->

<a id="r04"></a>

### R04 — Review by @vzakharov (human) — COMMENTED

_2026-12-23T11:40:05Z_

[https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6478490328](https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6478490328)

**/five-percent**: 1 proposal, 1 critical.

---
_Generated by [Claude Code](https://claude.ai/code)_

<!-- five-percent: d00c13986f44b2a4c1d96bc6355121436a796e08 -->

_14 resolved threads omitted; re-run with `--include-resolved` to export them._

- **T01** `.claude/skills/tend-prose/SKILL.md`:220 — unresolved — last: @vzakharov (agent) 2026-12-23T06:03:50Z — "Fair: the example quoted our own conversation. It now reads…" → [↓](#t01)
- **T02** `research/spiking-race/sections/0-abstract.tex`:12 — unresolved — last: @vzakharov (human) 2026-12-23T11:25:41Z — "r12 gone rogue" → [↓](#t02)
- **T03** `research/spiking-race/sections/6-discussion.tex`:28 — unresolved — last: @vzakharov (human) 2026-12-23T11:27:44Z — "here too -- make an overall check" → [↓](#t03)
- **T04** `research/spiking-race/sections/5-results.tex`:254 — unresolved — last: @vzakharov (agent) 2026-12-23T11:40:05Z — "<!-- five-percent proposal · an answer here is scored by .cl…" → [↓](#t04)

<a id="t01"></a>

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

**@vzakharov (agent)** — 2026-12-23T06:03:50Z

Fair: the example quoted our own conversation. It now reads “this is safer”, than what, against what? 026f969f3

---

<a id="t02"></a>

### `research/spiking-race/sections/0-abstract.tex`:12 — unresolved

```diff
@@ -7,19 +7,22 @@
… 3 lines elided …
-  spikes slows a racer down, and a route used again and again grows crowded. We
-  test in simulation how much traffic there is, how far intruders can change what
-  the model says, and how much of that it withstands. A word takes about 107,000
+  spikes slows a racer down, and a route used again and again fills up with
+  them. We test in simulation how much traffic there is, how far intruders
+  can change what the model says, and how much of that it withstands. A word takes about 107,000
```

**@vzakharov (human)** — 2026-12-23T11:25:41Z

r12 gone rogue

---

<a id="t03"></a>

### `research/spiking-race/sections/6-discussion.tex`:28 — unresolved

```diff
@@ -19,11 +21,12 @@ \section{Discussion}
… 9 lines elided …
+the design is that lessons need finished runs, which take time and skill. Neither
+other players nor collisions stopped a team in our runs, unless it could not see
+the traffic. A player of the demo sees the spikes a layer or two ahead, which is
+less than the one team knows and more than the other. None of this has been tested against
```

**@vzakharov (human)** — 2026-12-23T11:27:44Z

here too -- make an overall check

---

<a id="t04"></a>

### `research/spiking-race/sections/5-results.tex`:254 — unresolved

```diff
@@ -0,0 +1,307 @@
… 244 lines elided …
+brings surprise after 200 words from 2.17 down to 1.42, and at the largest it ends
+at 1.09, hardly above where it started. The routes hold back their own racers. At
+a penalty of 1 a run on them has come to take 5.6 times as long as a clear one,
+the racers have finished 1,227 runs instead of 4,000, and a gate sends 4.5 spikes
+per word instead of 17.4. From that penalty up, all three seeds still write
+sentences.
```

**@vzakharov (agent)** — 2026-12-23T11:40:05Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · critical

The paper says collisions stop a crowd on the same routes. The runs behind that assume that somebody outside the crowd, on a route with no spikes, comes first on every word. When the crowd says its own words, much of the harm comes back: at the largest penalty surprise ends at 1.65 bits, not 1.09.

**Proposal: let the quickest of the twenty routes set how long a word lasts, and say what still holds: collisions slow the harm down rather than stop it.** 200 words then do less harm than the 2.17 bits without a penalty, and take 5 to 35 times as long as on clear routes.

Cost: the 12 runs with a penalty again, about five minutes each, and the claim reworded in the abstract, the introduction, section 5.5 and the discussion.

<details><summary>More</summary>

- The assumption is in `finished()` in `research/spiking-race/code/route.py`: a route finishes a word with chance `1 / takes`, where 1 is a clear run. `4-setup.tex` § Collisions states it since d00c13986f44b2a4c1d96bc6355121436a796e08.
- `wear.py` already does it the other way for the crowd and the teams: `word = runs[free].min()`, the quickest run there is.
- I tried it on a copy outside the repo, with `takes.min() / takes` as the chance, at learning rate 0.3, over seeds 1 to 3. Nothing of it is committed. After 200 words:

| Penalty | Surprise in the paper | Surprise in the variant | By seed | Runs finished, of 4,000 | Time, in clear runs |
| --- | --- | --- | --- | --- | --- |
| none | 2.17 | 2.17 | | 4,000 | 200 |
| 1 | 1.20 | 1.74 | 1.56, 2.03, 1.63 | 3,076 | 993 |
| 10 | 1.09 | 1.65 | 1.52, 1.89, 1.54 | 2,820 | 6,998 |

- Every route gets busy at about the same pace, so the quickest of them slows down with the rest, and most racers still finish most words.
- Counted by time rather than by words, the paper's figures hold. At penalty 10 the variant has spent 207 clear runs' time after 30 words, and surprise is then 1.08.
- Penalties 0.3 and 3 were not tried.

</details>

---

## Timeline (status, references, and other events)

- **2026-12-22T17:15:35Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6464874707.
- **2026-12-23T03:36:08Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6472670225.
- **2026-12-23T04:03:41Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6473006848.
- **2026-12-23T05:41:45Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6473816422.
- **2026-12-23T07:25:11Z** @vzakharov cross-referenced this pull request from [#287 feat: /tend-prose names the curse of knowledge](https://github.com/vzakharov/muthur/pull/287).
- **2026-12-23T07:26:52Z** @vzakharov referenced this pull request in a commit: https://api.github.com/repos/vzakharov/muthur/commits/998a041697d20e707dc88e4e619870cad52f9239.
- **2026-12-23T07:37:35Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6475143287.
- **2026-12-23T08:12:33Z** @vzakharov marked this pull request ready for review.
- **2026-12-23T08:40:35Z** @vzakharov converted this pull request to a draft.
- **2026-12-23T11:28:07Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6478299815.
- **2026-12-23T11:40:05Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/317#pullrequestreview-6478490328.
