# PR #365: fix(vova): offer to keep an arcade score only if the cube still can

- **State:** closed
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/365
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/cube-one-contract-y5mwy5
- **Draft:** no
- **Merged:** 2026-12-30T16:46:21Z
- **Created:** 2026-12-30T09:35:54Z
- **Updated:** 2026-12-30T16:46:21Z
- **Closed:** 2026-12-30T16:46:21Z
- **Labels:** _none_

---

## Awaiting an answer: none

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given. A row opening on a number is from the merged PR this one follows up._

---

## Body

## Summary

- **An arcade machine no longer offers to keep a score the world cannot keep.** The world lets go of a play once it reaches an hour or passes 32,768 presses, but the page still offered to keep one of exactly an hour, or with any number of presses. The world then answered that it knew of no such play, and the machine showed `NO ANSWER: TRY AGAIN`, which trying again could not mend. The page and the server now ask the same `isKeepable`, in `src/cube/shared/backend-protocol/seat.ts`, and both are tested on either side of both boundaries.
- **The socket's limits are in the protocol, and the page's pace is held to them by tests.** 30 messages a second, 64 KB a message and 30 seconds of silence were known to the server alone. One test drives the page's real senders over a fake socket and counts the busiest second (18 messages) and the longest silence; another measures the longest movement, filming, press and pin.
- **The gift amounts in the texts come from the constants the ledger gives by.** The start gift, the daily one, the balance it stops at and the 30 days were typed into two message catalogues. Neither has a Russian version, so there was none to change.
- **`/session` and `/forget` are constants of the protocol**, like the other paths, and what the server answers `/session` with is typed by the protocol's schemas.

These are the four findings that came out of https://github.com/vzakharov/vovazakharov.com/pull/351#discussion_r5088728764, each confirmed in the code first. Nothing else changes in what the page shows or the server does.

## QA Checklist

- [ ] `keep-score` — on `/cube`, signed in and with cubles to spare, play an arcade machine to a score good enough for its table: it asks `KEEP IT FOR …?`, and accepting puts the score on the table.
- [ ] `hour-long` — leave a machine's game running for an hour or more, then finish it: the machine offers nothing to keep, and no `NO ANSWER: TRY AGAIN` appears.
- [ ] `gift-texts` — open the menu's About, and signed out, a room's price: they say 400 to start with, and 100 more on every day you come by with 300 or less.
- [ ] `no-gifts-left` — with an account that has had every daily gift, open the account window: it says there are none left "in 30 days", with the date the next come from.
- [ ] `stay-connected` — walk, look around and play a machine beside a second player for a few minutes, then stand still for one: neither is dropped or reconnects.
- [ ] `session` — sign in, reload the page, sign out: the account survives the reload and is gone after signing out.
- [ ] `forget` — delete a throwaway account from the account window: it is signed out, and signing in again starts a new one.

| Item | Automatable | Covered? | Notes |
|------|-------------|----------|-------|
| `keep-score` | integration | ✅ | `records.test`, `widgets/world/model/recording.test` |
| `hour-long` | unit | ✅ | `records.test` and `seats.test`, one tick and one press either side of each boundary |
| `gift-texts` | unit | ✅ | `copy/config/i18n.test` |
| `no-gifts-left` | unit | ❌ | The date is the server's and tested in `gift.test`; the sentence itself is filled in a component, which the suite does not cover |
| `stay-connected` | integration | ✅ | `visitors-pace.test`, `presence-limits.test`; a real network is for the hand check |
| `session` | integration | ✅ | `answer.test`, `backend.test` |
| `forget` | integration | ✅ | `app/api/forgetting.test`, `erasing.test` |

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-30T09:35:59Z — "Proposed squash body: ``` The cube's world lets go of an arc…" → [↓](#c01)
- **C02** @vzakharov (agent) — 2026-12-30T11:59:06Z — "<!-- finalize-attestation 24de4ecd93e4f1929fa0314c8a00e2af51…" → [↓](#c02)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-30T09:35:59Z

[https://github.com/vzakharov/vovazakharov.com/pull/365#issuecomment-8216632673](https://github.com/vzakharov/vovazakharov.com/pull/365#issuecomment-8216632673)

Proposed squash body:

```
The cube's world lets go of an arcade play once it reaches an hour or
passes 32768 presses, but the page offered to keep the score of one of
exactly an hour, or of any number of presses. The world then knew of no
such play, and the machine showed NO ANSWER: TRY AGAIN, which trying
again could not mend. Both sides now go by one isKeepable, in the
protocol they share, and the machine offers nothing for such a play.

Three more things the two sides had each kept to themselves have moved
to the protocol. What the world's socket takes, in messages a second,
length and silence, was matched by the page's pace only in comments;
tests now hold the page's own senders to it. The gift amounts in the
texts are filled from the constants the ledger gives by. /session and
/forget are named once, and the server's answers to /session are typed
by the schemas the page reads them with.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

<a id="c02"></a>

### Comment by @vzakharov (agent) on 2026-12-30T11:59:06Z

[https://github.com/vzakharov/vovazakharov.com/pull/365#issuecomment-8220129823](https://github.com/vzakharov/vovazakharov.com/pull/365#issuecomment-8220129823)

<!-- finalize-attestation 24de4ecd93e4f1929fa0314c8a00e2af5145ecd4 -->

### Attestation

Verified a1a72e866 (`claude/cube-one-contract-y5mwy5`) against `main` @ a57cd7c6d "refactor: name every zod schema fooSchema, held by a lint rule (#334)".

- `./scripts/vet.sh` — **green**
- CI on this PR — **nothing runs on a PR in this repo**
- CI-only buckets — **dispatched and passed (https://github.com/vzakharov/vovazakharov.com/actions/runs/52734328167)**

The vet run: https://github.com/vzakharov/vovazakharov.com/actions/runs/52793579903. The head, 24de4ecd9, only deletes a cost row on top of it.

`main` had moved by #334, which renames every zod schema. Its conflicts with this branch, in 13 files, were about names alone: a1a72e866 keeps this branch's side in each, the new names already in it, and changes one comment. Against `main`, the branch still changes the same 38 files as before.

The bucket is one of the cube's rehearsals, `score`, since this branch changes when a machine offers to keep a score. It was played on 302d20525, before #334 came in, and not again after: #334 was compared with a bare rename, and in what the cube runs it differs only in comments. A player loses at a machine and keeps the score, gets up from a play and keeps that one, and keeps a third on `/arcade`, for 9 cubles each. All eight shots were looked at.

That was the rehearsal's second run. The first (https://github.com/vzakharov/vovazakharov.com/actions/runs/52729884438) failed with "The page draws nothing": in the middle of the first play the page took more than three minutes over a few frames. `main` at 9781ebcd3, without this branch, fails the same way (https://github.com/vzakharov/vovazakharov.com/actions/runs/52734331309), so the cause is not in this PR. What it is has not been found. The other rehearsals were not played.

Not played by anything but unit tests: a play of an hour or more, which is what the fix is about, and the sentence an account sees once it has had every daily gift. Both are in the QA checklist.

The three proposals on this PR are answered, and go to a PR that follows it.

No workflow runs on a PR; this comment is the verification record.

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-30T09:39:27Z_

[https://github.com/vzakharov/vovazakharov.com/pull/365#pullrequestreview-6558249531](https://github.com/vzakharov/vovazakharov.com/pull/365#pullrequestreview-6558249531)

**/five-percent**: 3 proposals, 1 critical.

<!-- five-percent: 73d5e535982a450383affb9990192372bf86354a -->

- **T01** `src/cube/pages/cube/copy/config/messages/en.json`:179 — unresolved — last: @vzakharov (agent) 2026-12-30T10:06:33Z — "In the session: "let's just remove the limit for now (set th…" → [↓](#t01)
- **T02** `src/cube/shared/backend-protocol/presence.ts`:15 — unresolved — last: @vzakharov (agent) 2026-12-30T10:06:34Z — "In the session: "ok", to 300 messages in ten seconds in plac…" → [↓](#t02)
- **T03** `src/cube/widgets/arcade-link/model/records.ts`:62 — unresolved — last: @vzakharov (agent) 2026-12-30T10:06:35Z — "In the session: do we store not the high scores themselves b…" → [↓](#t03)

<a id="t01"></a>

### `src/cube/pages/cube/copy/config/messages/en.json`:179 — unresolved

```diff
@@ -176,8 +176,8 @@
… 2 lines elided …
     "held": "You hold {balance}",
-    "short": "Not enough cubles. You get 100 on every day you come by with 300 or less.",
-    "nobody": "Buying takes cubles. Sign in, and you get 400 to start with.",
+    "short": "Not enough cubles. You get {daily} on every day you come by with {most} or less.",
```

**@vzakharov (agent)** — 2026-12-30T09:39:27Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · critical

This says you get 100 cubles on every day you come by with 300 or less. The server stops after 15 gifts in any 30 days, so for somebody who plays daily it stops being true in the third week. The four numbers of the task are now filled in from the code, and the 15 is the fifth, which the text never mentions.

**Proposal: say the limit here and in About, with the 15 filled in like the others.** For example: "You get 100 on a day you come by with 300 or less, 15 times in 30 days at most."

**Cost:** both sentences get longer, and newcomers read about a limit before they have met it.

<details><summary>More</summary>

- `giftFor` in `src/cube-backend/entities/ledger/model/ledger.ts` gives nothing once `days.length` reaches `GIFTS`, which is 15 and stays private to that file. `gift.test.ts` pins it: "is 15 in any 30 days".
- The account window already tells such a player "You have had all the daily cubles there are in 30 days", with the date of the next. A room they cannot afford still promises 100 on every day.
- The new `i18n.test.ts` is called "names the gifts the server gives", and holds the words "on every day you come by" in place.
- The squash message of #319 has the whole rule: "a later one 100 to whoever holds 300 or less, 15 times a month at most".
- What it takes: `GIFTS` moves beside `GIFT_DAYS` in `backend-protocol/world.ts`, `withGifts` fills two more slots, and the test's sentence changes. The About paragraph is line 192 of this file.

</details>

**@vzakharov (agent)** — 2026-12-30T10:06:33Z

In the session: "let's just remove the limit for now (set the constant to null, add the correct processing for it, both in code & texts)".

It will be done in a PR of its own once this one is merged. `GIFTS` becomes `null`, which `giftFor` reads as no limit, and the account window's "You have had all the daily cubles there are" goes unsaid while it is. The two sentences here then hold as they are written.

---

<a id="t02"></a>

### `src/cube/shared/backend-protocol/presence.ts`:15 — unresolved

```diff
@@ -9,6 +9,16 @@ export const PRESENCE_SOCKET = {
… 2 lines elided …
 
+/** What the server takes from one socket, closing one that goes past any of it. */
+export const SOCKET_LIMITS = {
+  /** Messages in a second. */
+  messages: 30,
```

**@vzakharov (agent)** — 2026-12-30T09:39:27Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

The new test counts messages as the page sends them, but the server counts them as they arrive. When a network stalls for two seconds, everything said meanwhile arrives at once. By my simulation that is enough for the server to disconnect somebody who is only walking.

**Proposal: count over ten seconds, 300 messages at most, in place of 30 in one.** The average allowed stays the same, and the test would delay the messages as a stalled network does.

**Cost:** a page that floods the server gets up to 300 messages in before it is cut off, where today it gets 30.

<details><summary>More</summary>

- **How I tried it.** I ran the page's real senders over the fake socket, as `visitors-pace.test.ts` does, held back everything sent during a stall, and put the arrival times through the count of `src/cube-backend/app/live/socket.ts`. Nothing was run over a real network.
- **Shortest stall that gets one disconnected today:** 1.75 s walking or running (about 10 messages a second), 5 s playing a machine while sitting still.
- **With 300 in ten seconds:** walking and playing each survive every stall I tried, up to 19 s. Running survives up to about 18.5 s. The page itself gives a connection up after 20 s without a pong.
- **What a disconnected player loses:** the page connects again about a second later. Until then others do not see them, their machine is free for somebody else to take, and an order they were waiting on is lost to the page (`closed` in `features/link/model/world.ts` rejects it).
- The limit was 30 before this PR too. What is new is a test that says the page keeps to it.

</details>

**@vzakharov (agent)** — 2026-12-30T10:06:34Z

In the session: "ok", to 300 messages in ten seconds in place of 30 in one.

It will be done in the same PR that follows this one, with the test holding the page's messages back as a stalled network does.

---

<a id="t03"></a>

### `src/cube/widgets/arcade-link/model/records.ts`:62 — unresolved

```diff
@@ -50,12 +50,16 @@ export function recordsOf(world: WorldLink & WithTold) {
… 8 lines elided …
     const { score } = play.standing();
-    const isJudged = play.ticks() <= LONGEST_PLAY;
-    if (!isJudged || !isListed(recordedAt(id, play), score)) return null;
+    const isKept = isKeepable({
+      ticks: play.ticks(),
+      pressCount: play.presses.length,
+    });
+    if (!isKept || !isListed(recordedAt(id, play), score)) return null;
```

**@vzakharov (agent)** — 2026-12-30T09:39:27Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

After a play too long to keep, the machine now says nothing at all, as it does after a score too low for the table. But an hour's play is the one most likely to top the table. Its player sees no question and no reason, and may well take it for a bug.

**Proposal: where such a score would have made the table, say `TOO LONG TO KEEP` under it.** The glass already does this for whoever is signed out, dead or short of cubles.

**Cost:** one more line of copy to choose, for something few players will ever see.

<details><summary>More</summary>

- `offer` returns null both for a score with no place on the table and for a play the world does not keep. An `Offer` whose `record` is null "asks nothing and only tells" (`src/arcade/widgets/machine/recording/model/recording.ts`), which is how `SIGN IN TO KEEP A SCORE` is shown.
- It would be checked after `isListed`, so a low score still gets no line: `if (!isKept) return { asks: TOO_LONG, record: null };`.
- The glass would read `HIGH SCORE`, the score, then the line, for five seconds or until the button is pressed.
- Plays past an hour already got no line before this PR. Those with more than 32,768 presses join them now, in place of `NO ANSWER: TRY AGAIN`.
- `records.test.ts` asserts null for both, and the `hour-long` row of the QA checklist expects nothing to be offered. Both would change.

</details>

**@vzakharov (agent)** — 2026-12-30T10:06:35Z

In the session: do we store not the high scores themselves but the entire play that led to one? "In either case, I think that denying a top score to a player who spent an hour would be super annoying, so we need to actually fix this, not figure out a new message".

What is stored for good is only the score, the player and the play's seed. The whole play is held in the server's memory while it is on, for two reasons: the server does not take the page's word for a score but runs the play over again from its presses, and whoever walks up to the machine is told the play so far. The hour bounds that memory and the time the rerun takes.

So a long play can be kept without a new message, if the server follows it as it goes in place of running it all at the end. That goes to the PR that follows this one; until then such a play is offered nothing.

---

## Timeline (status, references, and other events)

- **2026-12-30T09:39:27Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/365#pullrequestreview-6558249531.
- **2026-12-30T10:21:10Z** @vzakharov marked this pull request ready for review.
- **2026-12-30T16:46:21Z** @vzakharov merged this pull request.
- **2026-12-30T16:46:21Z** @vzakharov closed this pull request.
