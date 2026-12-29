# Relay 1: one home for what the cube's page and server share

Parked 2026-12-29, about 19:05 UTC, by the cache keepalive's last wake. No
source is changed yet: the work waits for vzakharov/vovazakharov.com#351.

## Standing constraints

- "If PR #351 has not merged yet, start from `main` once it has: it moves
  backend files."
- "The findings come from reading the code, so confirm each before changing it."
- "Follow the repo's CLAUDE.md and `.claude/rules/masd.md`."

## The conversation

1. **Operator** (the opening prompt, verbatim):

   > In vzakharov/vovazakharov.com, the cube's frontend (`src/cube`) and backend
   > (`src/cube-backend`, which may import from `cube`) share one contract,
   > `src/cube/shared/backend-protocol`, but a few values are still known to one
   > side or typed twice. Background: the reply in
   > https://github.com/vzakharov/vovazakharov.com/pull/351#discussion_r5088728764.
   > The findings come from reading the code, so confirm each before changing it.
   > If PR #351 has not merged yet, start from `main` once it has: it moves
   > backend files.
   >
   > 1. A bug. `src/cube-backend/entities/presence/model/seats.ts` stops keeping
   >    a play when `until >= LONGEST_PLAY` or its presses pass `MOST_KEPT` (1
   >    << 15). The client's `offer` in
   >    `src/cube/widgets/arcade-link/model/records.ts` only checks
   >    `play.ticks() <= LONGEST_PLAY`, so a play of exactly an hour, or with
   >    more presses than that, is offered for keeping, refused as
   >    `nothing-there`, and shown as "NO ANSWER: TRY AGAIN". Put one rule for
   >    "can this play be kept" in `src/cube/shared/backend-protocol/seat.ts`,
   >    use it on both sides, and cover the boundary with tests on both.
   > 2. `/session` and `/forget` are string literals in
   >    `src/cube-backend/app/api/answer.ts` and
   >    `src/cube/features/account/model/backend.ts`. Make them constants of the
   >    protocol, as `GOOGLE_PATH`, `LEDGER_PATH` and `DRAWING_PATH` are. Type
   >    the `/session` response bodies by the protocol's own schemas too.
   > 3. The gift amounts (400 to start, 100 a day, "300 or less", 30 days) are
   >    typed into `src/cube/pages/cube/copy/config/messages/en.json` and
   >    `src/cube/widgets/account-window/config/messages/en.json`, apart from the
   >    constants in `src/cube-backend/entities/ledger/model/ledger.ts`. Fill
   >    the text from shared constants. Check the `ru` messages, if these
   >    catalogues have any.
   > 4. The socket's limits (30 messages a second, 64 KB a message, 30 s of
   >    silence) live only in `src/cube-backend/app/live/socket.ts`; the
   >    client's pace (`PING_MS`, `MOVE_MS`, `EVERY`) is matched to them by
   >    comments. Move the limits to the protocol and have a test hold the
   >    client's pace to them.
   >
   > Follow the repo's CLAUDE.md and `.claude/rules/masd.md`. Done when each
   > value has one home, the tests cover the boundary in 1, and
   > `./scripts/vet.sh` is green.

   **Agent**: nothing changed yet, since #351 had not merged and conflicted with
   `main` after #350. Read all four findings against #351's head and reported
   that they hold, with what each turned up (§ "Decisions"). Said it would do
   the work directly rather than write a plan, and that the word `plan` reverses
   that. The operator has not answered.

2. No operator message since. Notifications about #351 (subscribed, conflicting,
   back to draft) each got a line; the last such line is the one
   `(verbatim in Last agent turn)`.

## Intent

Every value both sides rely on has one home in the protocol, so that neither
side can drift alone; the unkeepable play stops being offered; `vet` is green.
The other two items of the background comment, the beings' animation timings and
the island's signalling messages, are not in the ask.

## Decisions

- **No plan file** (`/task` Step 1): four small, separate changes the operator
  has already specified, each file nameable in advance.
- **Wait rather than build on #351's head**: the operator's own instruction.
- **Item 1.** Confirmed. The rule takes ticks and a count of presses: kept while
  ticks are under `LONGEST_PLAY` and presses at most `MOST_KEPT`, which moves to
  `seat.ts` with it. `LONGEST_PLAY` stays as it is in the `PRESSED` schema and
  in `goOn` of `arcade-link/model/wire.ts`, which is how a page tells the server
  that a play has overrun. `ticks > LONGEST_PLAY` in
  `features/orders/scores/model/recording.ts` is another rule, how much an
  account may have judged ahead of time, and stays. The page's test
  (`records.test.ts`, "is not asked about where it has no place") tries only
  `LONGEST_PLAY + 1`, so it misses the bug: it needs the last keepable play and
  the first unkeepable one, by ticks and by presses. `seats.test.ts` has the
  first unkeepable ones already, and lacks the last keepable tick.
- **Item 2.** Confirmed. `answer.ts` builds both the session's body and the
  refusal's `{ reason }` untyped; `SESSION` and `REFUSAL` in `wire.ts` are their
  schemas. The tests on both sides type the paths by hand as well.
  `src/backend/shared/log/logger.test.ts` uses `/session` as a sample only, and
  `backend` may not import `cube`.
- **Item 3.** Confirmed: `offer.short`, `offer.nobody` and the second paragraph
  of `menu.aboutText` in the page's catalogue, `giftsFrom` in the account
  window's. No `ru` catalogue exists under `src/cube`. "300 or less" is
  `GIFTED_TO - DAILY_GIFT`, derived rather than given a constant. `fillSlots`
  throws on a slot its message has no place for, and `start-menu.tsx` maps
  `aboutText` paragraph by paragraph with one key each, so the page's three want
  filling as strings where the catalogue is exported
  (`pages/cube/copy/index.ts`), as `pages/arcade/account/ui/arcade-account.tsx`
  does with `SCORE_PRICE`. `giftsFrom` already goes through `fillSlots` for its
  `{date}`.
- **Item 4.** Confirmed. `MOVE_MS` is not the whole pace of moves: a footstep, a
  new room and a changed watch go out at once (`move` in
  `pages/cube/scene/contract/ui/visitors.ts`), so the test counts footsteps too.
  The three constants sit in `features/link`, `widgets/arcade-link` and
  `pages/cube/others`, so the test belongs in the page, entering the lower
  slices by their `index.test-only.ts`. The test also covers message size: a
  full `press` is about half of the 64 KB, and the largest `pin` about 60 KB by
  arithmetic alone, not yet run. The server compares `data.length`, which is
  characters.

## Errors and dead ends

- `estimate.py` run from a side worktree wrote the estimate there, where the
  hook does not look; run it from the main checkout.

## State

- **Branch** `claude/cube-one-contract-y5mwy5`, renamed from
  `claude/intelligent-fermi-y5mwy5`, which was never pushed. It is `main` at
  ad9246d63 plus this summary. No PR, no plan file.
- **vzakharov/vovazakharov.com#351**: open, a draft again since 18:06 UTC,
  conflicting with `main`, its head 64b472c25 a relay summary of its own: that
  session parked too. The merge is the operator's to bring about.
- **The parked session still listens**: it is subscribed to #351, and has a
  scheduled check, `trig_01VpYkgiiKe2nwUHDiH758Uv`, for 2026-12-30 08:11 UTC.
  Both stand down if this branch has commits past this summary. A session that
  takes the work over archives the parked one, which ends both.
- **Estimate**: 5 h middle developer for the whole task. The parked session
  holds 1 h of it: "Each reported mismatch had to be traced through both sides
  before touching it: which limit drops a play, what bypasses the client's pace,
  and where the typed amounts come from." The remaining 4 h middle developer are
  the successor's: four bounded moves into an existing contract, with tests that
  hold both sides to it across several slices.

## Pointers

- `src/cube/shared/backend-protocol/`: `seat.ts`, `wire.ts`, `world.ts` (`GIFT`)
  and `presence.ts` (`PRESENCE_SOCKET`), with `index.ts` as the barrel.
- The four items' own files are named in the prompt above; #351 keeps those
  paths, as of its head 64b472c25.
- The background comment:
  `gh api repos/vzakharov/vovazakharov.com/pulls/comments/5088728764 --jq .body`.
- #351's state:
  `gh api repos/vzakharov/vovazakharov.com/pulls/351 --jq '{merged,draft,mergeable_state}'`.
- This session, for its transcript:
  https://claude.ai/code/session_01WLCYzvsKFyj3GN2wrX7NgX

## Next step

Check whether #351 has merged. If it has, bring `main` into this branch, look
again at the four findings in the files as they now stand, and do the work
through `/go` § "Planless entry", the opening prompt above being the task. If it
has not, wait for it: "start from `main` once it has".

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
PR 351 has just gone back to draft, so the merge is a little further off. I'm still waiting, and nothing has changed on my side.
```
