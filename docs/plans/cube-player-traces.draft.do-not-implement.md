> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# What the cube keeps of a player: in the world, and with them

## Context

Three follow-ups to #319, in the operator's words:

> let's keep figures of signed out players at the spot where they signed out

> revenants stop chasing who was never there, and any items taken/rooms
> bought/etc. get to their initial state […] the items can just be placed in
> respective spots, while the mannequins should walk (as if they have already
> "revenged"). if they are burning atm, they should still reach the shower, and
> walk afterwards

> we want to store all/most data that we store locally now as part of the drive
> container. but if the person is not logged in then locally. this should be
> "married" in a DRY way

## The split: two slices, a PR each

- **Parent issue** — "What the cube keeps of a player, in the world and with
  them".
- **Slice 1, this PR** — "Figures of players who are away, and a deletion that
  leaves nothing behind". Nearly all of it is the world's server and its ledger.
- **Slice 2** — "What a player keeps goes with them, in Drive or in the
  browser". The page, Google's sign-in and one new endpoint.

The boundary is worth merging at: every find taken before slice 1 is live is one
whose taker nobody recorded, while slice 2 waits for a Google client secret that
only the operator can create. No open issue covers either slice.

## Slice 1, in full

### Whose doing an entry is

- The `entry` table gains a nullable `account` column: whose doing the entry is.
  It stays beside the published JSON and is never in it, so `GET /ledger`, the
  nightly copy and the pages say no more about a taker than they do today.
- `write(writing, account)` in `entities/ledger` fills it: the buyer of a room,
  the taker of a find, the player of a pocket. A `mannequin` entry gets none,
  since its being answers for it.
- Migration `0006`, generated and then extended by hand as `0003` and `0004`
  were, adds the column and fills it for what is there: `room` by its `owner`,
  `player` by its `player`, and `find` by whoever carries the matchbox found in
  that room. Loose matches taken before this stay nobody's.

### An entry that says "as it was before"

- `ENTRY` gains `{ about: 'undone', thing, seq }`, `thing` being what `thingOf`
  answers for the entry it replaces; `thingOf` of an undone entry is that
  `thing`.
- Its three readers then need little: `overlaid` lays it over by `seq` as any
  other, `alteredBy` picks entries by kind and so passes it by, and the nightly
  `keeping` sees a later `seq` rather than a lost entry.
- What tells players' own entries by `about === 'player'` (`World.#write`,
  `telling`, `bakedFrom`) asks one helper in `backend-protocol/ledger.ts` whose
  own an entry is, so an undone pocket stays off everybody's pages too.
- A page opened before the deploy cannot parse the new kind: it misses that one
  message and shows the find still taken until it is loaded again. Accepted.

### Deleting

- **`POST /forget` takes the page's `session` beside Google's token**, optional,
  since starting over has none.
- The Worker opens the session and checks its mark against the keys that Google
  account's record holds, **before** retiring anything. A mismatch means the
  player picked another Google account in the window: it answers 403, nothing is
  deleted, and the window says so. Today that deletes the other account's key.
  The check needs a new account command, `keys`, that reads the hashes and
  changes nothing.
- **The page tells the server first and deletes `cube.json` after**, the reverse
  of today, so a failure halfway can be tried again.
- `World.retire(marks)` becomes `World.forget(marks, account | null)`. In order:
  retire the marks, dismiss the sockets, then in one transaction write `undone`
  over every entry with that `account`, let their beings go, and delete their
  rows in `gift`, `taxed`, `place` and `waiting`. What the object holds in
  memory (`struck`, `owed`, the figure) goes too.
- **Not covered, on purpose**: a key deleted by hand in Drive, then "start
  over". The server cannot tell which ID that was without a link from the Google
  account to the ID, which the privacy page promises nobody has. The policy will
  say to use the button instead.
- **Nor are deletions made before this is live**: the server has no list of
  them, so what those players left stays, their revenants included. The live
  ledger started empty with the deploy of #319, so there are few if any.

### Mannequins whose player is gone

`LIFE.by` becomes nullable: null once whoever lit it has deleted their data. A
new `Beings.release(account)` sets it, and per state:

- **hunting, lunging or wandering** — `sated`, as after a kill: it stands a
  while, then walks home.
- **doused** — the same course under the water, ending in `home` rather than
  `hunt`.
- **lit** — runs on to its shower as before; `arrived` at `douse` then plans
  `home` where `by` is null.
- **already on its way home** — goes on.

Back on its stand it settles for good, as after a kill. One that had killed its
player and gone home before the deletion stays as it is: it has nothing of
theirs about it.

### Figures of those who are away

- `Rooms` learns to hold a body with no viewer: `stand(id, pose)` and
  `unstand(id)`, over the `#appear` and `#leave` that players' bodies use.
- `World` keeps a `figures` map, account to a random id made afresh each time. A
  figure appears when the player's last socket goes (`#part`), and for every
  `place` row when the object wakes. It goes at the player's first **move**
  rather than their hello, so a page that says hello and never walks does not
  take it away.
- None for the dead (a death waits for them), none for those out on the island,
  and none above floor 7, where players do not see each other.
- `bodyOf(account)` answers with the figure's id where no page is open, so a
  revenant standing by looks at the figure.
- Nothing changes on the wire or in the page: a figure is a body that does not
  move.

### Words

- `privacy.md`: "Your player ID" (your body stays where you left it, seen but
  not named), "What is public" (undone entries; earlier copies stay in the
  repository's history), "Deleting it", and the date.
- `eraseWhy` and a new line for the wrong Google account in `en.json`. Proposed
  `eraseWhy`: "This deletes your cube key and everything you have in the cube.
  Your cubles are gone, your rooms go back on sale, and what you took is back
  where it lay. It can’t be undone. Sign in with Google to go on."
- `docs/cube-payments/plan.md`: drop the two bullets, and correct § "Identity"
  on what a deletion leaves.
- `src/cube/CLAUDE.md`: the ledger can say a thing is as it was.

### Tests

- Migration: rooms, pockets and finds get their accounts; loose finds do not.
- `overlaid`, `alteredBy`, `keeping` and `bakedFrom` over an undone entry.
- World: after `forget`, the room is for sale and the find can be taken again;
  another player's are untouched; the public ledger names no taker; an order in
  flight changes nothing.
- `/forget`: a session of another account deletes nothing; one with no session
  still retires.
- Beings, one for each state above, the lit one through its shower and home.
- Figures: appear on leaving and on waking; go at a move, not at a hello; none
  for the dead, the island or a deleted player.
- `pnpm rehearse:*` on the preview, plus a deletion there while a mannequin
  burns.

## Slice 2, coarse

**When may the page write to Drive, days after a sign-in?** Google's token lasts
about an hour, and a new one in the browser takes a click and a window. The way
through is a refresh token that lives **in the player's browser and nowhere
else**:

- Sign-in asks Google for a code instead of a token. The Worker swaps it, using
  a client secret, and hands both tokens to the page.
- Later the page sends its refresh token to the Worker and gets a fresh access
  token back. The Worker keeps and logs neither, so the server still holds no
  link from a Google account to an ID. The risk noted in `cube-payments/plan.md`
  is about a Worker holding one.
- Signing out drops it from the browser; deleting the data revokes it.
- The cost: Google shows its consent screen at each sign-in, since that is what
  guarantees a refresh token, and somebody who gets into that browser's storage
  can open the cube's folder, as they can already use the session kept there.

**One way of keeping things.** A `keeping` feature holds named sections, each
with a schema and a rule for merging two copies: the map a union of its rows,
which `import` already does; the map and run switches, the later change wins.
Sections are filed in the browser by player, or by nobody while signed out, and
everything in the cube reads and writes only that. Drive is a second copy behind
it: read and merged at sign-in, written every few minutes and on leaving, in a
file of its own beside `cube.json`. "Delete my data" then empties the whole
folder rather than one file. The identity and its session stay outside, local.

**The operator sets up**: the client secret from Google Cloud as the GitHub
secret `GOOGLE_CLIENT_SECRET`, and checks that the consent screen is published,
since Google ends refresh tokens after 7 days for an app in testing.

## Answered by the operator

Given in the "Cube beings" session, which relayed them here.

- **Any way of leaving puts the figure there**, a closed page first of all:
  "yes, of course. I thought it was already the case. If it's not, then
  basically the original request moves to closing the page". A lost connection
  counts too, since the server cannot tell it from a closed page.
- **A figure looks as a player does now**, with nothing added about whose it is:
  "no changes to how it looks now for now, still thinking about how we want to
  represent players".
- **A map walked signed out joins the first account signed in to** (slice 2),
  and the signed-out one is emptied: "whatever's explored before signing in is
  added to the first signed in account".
- **Signing out clears that player's things from the browser** (slice 2), once
  Drive has them. If the last write failed, they stay filed under the player,
  unseen by others, until they are back.

## Still open

- **The refresh token in the browser** (slice 2). (a) As above. (b) No refresh
  token: Drive is written at sign-in and for about an hour after, and what is
  walked later waits for the next sign-in. **Assumed: a.** It does not hold up
  slice 1.

## DRY notes

- **One form for "as before"**, `undone`, for rooms, finds and pockets, rather
  than a nullable field on each kind.
- **One column says whose an entry is**, so a deletion is one query rather than
  a search by owner, by player and by taker. For rooms and pockets it repeats
  what their JSON says; `write` is the only place that sets it.
- **Going home is reused whole** (`sated`, `homing`, `settle`). `by: null` is at
  once the erased name and the reason not to hunt, so no flag is added.
- **A figure is an occupant of `Rooms`** by the paths players' bodies take, with
  no new wire message and nothing new drawn.
- **Slice 2** has one store with a second copy behind it, in place of a local
  and a Drive version of each thing kept.

## Decided against

- **The taker in the public entry**: it would publish where each player has
  been, for no reader.
- **The key's mark kept beside the public ID on the server**: it would cover
  every deletion, and let whoever holds the secret get from a Google account to
  an ID.
- **Deleting ledger rows outright**: pages and the nightly copy would never hear
  of it, and `keeping` would refuse the copy as a loss.
