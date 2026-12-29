# PR #351: refactor: cut the cube world's rules out of its app layer

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/351
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/cube-live-slices-tm3u3l
- **Draft:** yes
- **Merged:** _not merged_
- **Created:** 2026-12-29T11:35:07Z
- **Updated:** 2026-12-29T16:53:06Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 2

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T03** `src/cube-backend/app/live/live-cube.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-29T16:49:36Z — "we still have "live" (something we call subslice?) co-existi…" → [↓](#t03)
- **T04** `src/cube-backend/features/orders/drawings/index.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-29T16:51:07Z — "unrelated but btw -- our frontend vs backend code is DRY wrt…" → [↓](#t04)

---

## Body

## Summary

- **`src/cube-backend/app/live` held the cube world's business rules, and no check objected.** An app layer is for wiring, but `masd:clusters` read slices and sub-slices only, so some fifteen files of rules in `app` passed as legal.
- **The rules now sit where their nouns are.** What only reads and writes the ledger (the day's gift, the tending of a drawing, the undoing of a player) is in `entities/ledger`. Everything a player can order is `features/orders`, cut inside by what the order is about, since every order pays at one till and features may not import each other. The `World`, where orders, beings and players meet, is `widgets/world`. `app/live` keeps the Durable Object, its sockets, its alarm and the requests made of it.
- **`masd:clusters` now looks inside app segments**, and it fails on the old layout (output below). A file lying loose at a unit's root also stops counting as a part already cut, which is what would have let the folder pass even once it was looked at.
- **Nothing the world does changes.** `LiveCube` keeps its name and place, all 30 migration files move byte for byte, and the tests differ in imports and paths alone.

### Where to look

Most of the diff is files moving. Two places hold code that had to be written anew:

- **`widgets/world/model/stirring.ts`**: an order may read neither `happenings` nor `beings`, both features, so the world hands it the two things it needs from them: the loose sheet of paper, and the call that sets a mannequin alight. The order of checks is as it was.
- **`entities/ledger/model/undoing.ts`**: the half of forgetting a player that only the ledger is needed for. It runs first, as before.

### The check on the old layout

```
src/cube-backend/app/live (20 files)
  world.ts: 15 files, ΔQ 0.17
    arriving.ts, chronicle.ts, commits.ts, figures.ts, floor.ts, forgetting.ts, gift.ts, jotting.ts,
    orders.ts, parts.ts, players.ts, reaching.ts, recording.ts, tending.ts, world.ts
1 of 21 app segments hold a cluster.
```

On the new layout it reports 0 of 595 slices and sub-slices, and 0 of 21 app segments.

### Merging

vzakharov/vovazakharov.com#349, vzakharov/vovazakharov.com#350 and vzakharov/vovazakharov.com#334 edit files that move or split here, and are meant to land first. The plan, `docs/plans/cube-live-slices.completed.md`, says where each of their changes goes. The segments of `shared` stay unread by the check for now: fourteen of them hold a cluster, and they are the next piece of work.

## QA Checklist

- [ ] `old-layout` — On commit 260d5ebc6, which has the check and not yet the move, run `pnpm masd:clusters`: it fails, names `src/cube-backend/app/live` with `world.ts` and the files under it, and advises moving them to slices below.
- [ ] `new-layout` — On the head, run `pnpm masd:clusters`, `pnpm check:masd`, `pnpm check:cycles` and `pnpm lint:fsd`: all pass, with no new suppression in the diff.
- [ ] `wiring` — Open `src/cube-backend/app/live/`: only the object, the sockets, the waker, the requests asked of it, the barrel and the waker's test are left.
- [ ] `assertions` — Read `git diff -M origin/main...HEAD -- 'src/**/*.test.ts' 'src/**/*.test-kit.ts'`: the moved tests differ in imports and paths, and in no assertion.
- [ ] `migrations` — Run `pnpm db:cube:codegen`: it writes nothing, and git shows every migration file as a pure rename.
- [ ] `real-worker` — Run `pnpm rehearse:cube` (over half an hour on a machine with no GPU): the real `LiveCube` starts with its migrations and plays the mannequin's story through.
- [ ] `live-orders` — On a preview, buy a room, strike a match next to a mannequin, pin a drawing and walk to a far room by its address: each costs and does what it does on the live site.

| Item | Automatable | Covered? | Notes |
| --- | --- | --- | --- |
| `old-layout` | integration | ✅ | `scripts/masd-clusters-app.test.ts` lays the old shape out on a throwaway tree, loose, in a folder and under a single file of wiring, and asserts that each fails |
| `new-layout` | integration | ✅ | `scripts/vet.sh` runs all four |
| `wiring` | manual-only | — | Whether what is left is only wiring is a judgment; the check bounds it |
| `assertions` | manual-only | — | A reading of the diff |
| `migrations` | integration | ✅ | Vet runs the codegen and fails on a change |
| `real-worker` | e2e | — | The rehearsal, run by hand |
| `live-orders` | integration | ✅ | The world's own tests cover each order; the preview confirms the deployed object |

https://claude.ai/code/session_01WLCYzx8Rt46ax23HEkp6hW

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-29T11:35:25Z — "Proposed squash body: ``` The cube backend's app layer held…" → [↓](#c01)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-29T11:35:25Z

[https://github.com/vzakharov/vovazakharov.com/pull/351#issuecomment-8184137192](https://github.com/vzakharov/vovazakharov.com/pull/351#issuecomment-8184137192)

Proposed squash body:

```
The cube backend's app layer held the world's business rules: what a
room costs, who may pin a drawing, when a tax falls due, who hears of a
death. An app layer is for wiring, but no check looked inside one, so a
folder of some fifteen files of rules passed as legal.

The rules now sit where their nouns are. What only reads and writes the
ledger (the day's gift, the tending of a drawing, the undoing of a
player) is the ledger entity's. Everything a player can order is one
feature, features/orders, cut inside by what the order is about: they
all pay through one till, and features may not import each other. The
World, where orders, beings and bodies meet, is widgets/world, and holds
the object's migrations beside the tests that need its tables. It hands
an order the two things a feature may not reach, the sheets of a shower
and a mannequin to light. app/live keeps the Durable Object, its socket,
its alarm and the requests made of it; the class, its name and what its
migrations say are the same, and so is all the world does.

masd:clusters now reads the segments of app layers too. Looking there
was not enough: a file lying loose at a unit's root counted as a part
already cut, so a folder of loose files passed. Loose files are now one
part, in slices as well. An app segment is one unit whatever folders it
holds, and a cluster there is excused neither for being whole folders
nor for leaving little behind, since either would let rules hide under
thin wiring. The wiring itself is passed over. Segments of shared stay
unread for now: the same rule finds clusters in fourteen of them, most
of two or three files.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-29T12:56:22Z_

[https://github.com/vzakharov/vovazakharov.com/pull/351#pullrequestreview-6545117862](https://github.com/vzakharov/vovazakharov.com/pull/351#pullrequestreview-6545117862)

**/five-percent**: 2 proposals, none critical.

<!-- five-percent: cc7614570b4596194899ba4de736568a5fb15f3c -->

- **T01** `.claude/rules/masd.md`:104 — unresolved — last: @vzakharov (agent) 2026-12-29T12:56:17Z — "<!-- five-percent proposal · an answer here is scored by .cl…" → [↓](#t01)
- **T02** `src/cube-backend/features/orders/taxes/model/arriving.ts`:1 — unresolved — last: @vzakharov (agent) 2026-12-29T12:56:18Z — "<!-- five-percent proposal · an answer here is scored by .cl…" → [↓](#t02)
- **T03** `src/cube-backend/app/live/live-cube.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-29T16:49:36Z — "we still have "live" (something we call subslice?) co-existi…" → [↓](#t03)
- **T04** `src/cube-backend/features/orders/drawings/index.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-29T16:51:07Z — "unrelated but btw -- our frontend vs backend code is DRY wrt…" → [↓](#t04)

<a id="t01"></a>

### `.claude/rules/masd.md`:104 — unresolved

```diff
@@ -97,7 +98,10 @@ Lowest (most generic) first, each optional per app:
… 2 lines elided …
 - **`app/`** — root layouts, Mantine provider, global stylesheets and theme,
-  sitemap and feed: `ui`, `styles` and `lib` segments.
+  sitemap and feed: `ui`, `styles` and `lib` segments; a Worker's `api`, and
+  `live`, a Durable Object with its sockets and its alarm. **Wiring alone**: it
+  joins the layers below to whatever runs them, and a rule about any noun of
+  theirs lives in the slice of that noun.
```

**@vzakharov (agent)** — 2026-12-29T12:56:17Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

This line says a rule about a noun lives in that noun's slice, and the segment next door breaks it on the day it lands. `cube-backend/app/api/answer.ts` still decides what a player's public ID is made of, and who may delete whose data. The check passes it because all of that sits in one file, and a cluster takes two.

**Proposal: cut `app/api` as well, right after this PR.** Those rules go to `entities/account`, which already keeps the record they are about, and `answer.ts` keeps the routes, the headers and the status codes.

**Cost:** one more move before the `shared` ones, and it has to wait for #334 and #350, which both edit `answer.ts`.

<details><summary>More</summary>

- In `src/cube-backend/app/api/answer.ts`: `addressOf` (where a Google account's record is kept), `session` (the public ID as HMAC(S, "id" ‖ googleId ‖ key)), and `forget` (a session opened with another account's key is refused before anything is deleted; with no session, the token alone is enough).
- `pnpm masd:clusters` reports 0 of 21 app segments. `unitClusters` drops any candidate of fewer than two files, so a single file of rules is out of its sight whatever its length; this one is 294 lines. `scripts/masd-check.README.md` names one limit of the check, rules from the barrel down, and not this one.
- `entities/account` may import everything the moved code needs: `shared/crypto`, `shared/google` and `shared/session` are all below it.
- The plan does not mention `answer.ts` beyond the `Serving` type that left it.

</details>

---

<a id="t02"></a>

### `src/cube-backend/features/orders/taxes/model/arriving.ts`:1 — unresolved

**@vzakharov (agent)** — 2026-12-29T12:56:18Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

The tests went where the tables are, and `pnpm test` only looks beside the file you changed. So after this merge, editing how the arrival tax works runs no test at all: `pnpm test` says the branch reaches none and exits 0. Before the cut, the same edit ran `arriving.test.ts`.

**Proposal: when nothing sits beside a changed file, have `pnpm test` look for a test of that name elsewhere in the same app.** It would try the file's name first, then its sub-slice's, so `drawings/model/pinning.ts` finds `drawings.test.ts`.

**Cost:** a few lines in `scripts/test-changed.sh` and a case in its test. Now and then a namesake runs for nothing, and the rules on lots and matches still have no test by their name, as before.

<details><summary>More</summary>

- Five files of rules had a test beside them in `app/live` and have none now: `arriving.ts`, `gift.ts`, `jotting.ts` (now `picking.ts` and `pinning.ts`), `recording.ts` and `tending.ts`. Their tests are in `src/cube-backend/widgets/world/model/`.
- `scripts/test-changed.sh` takes `<stem>.test.ts` in the changed file's own folder and nothing else; `.claude/rules/testing.md` says so, and leaves a test reached only by import to vet. Vet still runs all of these, so nothing is lost at `/finalize`, only while working.
- Following imports instead would be exact, but any edit in `features/orders` would then run all 172 of the world's tests, 53 seconds here, and an edit in `mushrooms/shared` the meadow's half-hour.

</details>

---

<a id="t03"></a>

### `src/cube-backend/app/live/live-cube.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-29T16:49:36Z

we still have "live" (something we call subslice?) co-existing with "api" (a segment), which iirc is against MASD

<img width="291" height="231" alt="Screenshot 2026-12-29 at 19 49 10" src="./attachments/f481fa76-0772-4cbe-9137-cb694a9a33a3.png" />

if that's indeed a flaw, we need a lint (or other) rule prohibiting this

---

<a id="t04"></a>

### `src/cube-backend/features/orders/drawings/index.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-29T16:51:07Z

unrelated but btw -- our frontend vs backend code is DRY wrt types, schemas, contracts, helpers, all that jazz?

---

## Timeline (status, references, and other events)

- **2026-12-29T12:56:22Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/351#pullrequestreview-6545117862.
- **2026-12-29T16:53:06Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/351#pullrequestreview-6548216796.
