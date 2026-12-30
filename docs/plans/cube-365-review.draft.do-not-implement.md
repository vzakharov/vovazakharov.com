> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# The three answers on #365

What Vova decided on the threads of
https://github.com/vzakharov/vovazakharov.com/pull/365, built in one PR.

## 1. The daily gift has no limit

- `GIFTS` in `ledger.ts` is `null`. `giftFor` takes the limit as an argument
  that defaults to it, so the suite holds both the world as it is (no limit) and
  a limit of 15, for the day one comes back.
- With no limit `giftFor` never says when the next gifts come, so the server
  sends no `giftsFrom` and the account window's sentence goes unsaid. The
  sentence and its slot stay, being what a limit would need.
- "On every day you come by with 300 or less" is then true as written.

## 2. 300 messages in ten seconds

- `SOCKET_LIMITS.messages` becomes `{ most: 300, within: 10_000 }`, which
  `socket.ts` counts by.
- `visitors-pace.test.ts` holds back what the page's real senders say during a
  stall, delivers it at once, and counts any ten seconds of arrivals.
- `socket.ts` has no test, so it gets one: 300 are taken, one more closes the
  socket, and ten seconds later there is room again.

## 3. A play of any length can be kept

Today the server keeps every press of a play, and on `record` runs all of it
over again. An hour bounds the memory and that run.

**The server runs each play as its presses arrive**, so its score is known
whenever it is asked for, and nothing about the score depends on the play's
length.

- `arcade/entities/game`: beside `outcomeOf`, which runs a finished play from a
  whole list of presses, `rerunOf` is run on as far as the play is known.
  Presses that have been run are let go of.
- `cube-backend/features/orders/scores/model/following.ts` runs all the plays
  that are on, in turns: 2000 ticks at one go, some 20 ms, and 50 ms between
  goes. A play of 30 ticks a second takes a few hundredths of a percent of that.
  The bound is on all plays together, so no page can take the world's time from
  the others by claiming a long play, and the budget of an hour per account goes
  away.
- `Seats` hands it each coin and each press, and lets go of it with the seat.
- The hour goes from the protocol: no `LONGEST_PLAY`, no `isKeepable`, on the
  page or on the server. One press may come up to some 300 hours after the last,
  which is what keeps a message inside its 64 KB.

**A lost connection.** The page tells the whole play again, as it does today,
and the server catches up with it, a play of an hour in some four seconds, one
of ten hours in forty. A score asked for meanwhile waits for it.

**What still has a bound:**

- Whoever walks up to a machine is told the play so far from its presses, kept
  up to 32,768 as today (an hour of nine a second, more like three of ordinary
  play). Past that, those already watching go on watching, and somebody who
  comes later sees the player at the machine but not their screen.
- A play told again after a lost connection is followed while no more than
  262,144 of its presses wait to be run, some eight hours of nine a second.

## Order

1, 2, 3, each a commit of its own with its tests. No migration.

## DRY notes

- `outcomeOf`, which the rehearsal and the tests ask for a whole play's score,
  stays as a few lines over `rerunOf`: one way to run a play nobody looks at.
- `pressesRead` (a list that may grow) and the server's reader (a queue that
  forgets) share one reader, which differs only in where the next press is from.
- The page's own watching of others' plays (`fedTo`) stays apart: it runs a play
  with pictures and sound at a pace to be looked at, over a session the server
  has none of.
- The new count of messages is written once, in `socket.ts`. The page's test
  counts by any ten seconds, which is stricter, and shares only the numbers.
