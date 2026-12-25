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

## The split: two slices, built in parallel

The operator's condition for two PRs rather than one: "if you think you can
handle both in parallel from one session (with whatever subsessions you need)".

- **Parent issue** — "What the cube keeps of a player, in the world and with
  them".
- **Slice 1, this PR** — "Figures of players who are away, and a deletion that
  leaves nothing behind". Nearly all of it is the world's server and its ledger.
- **Slice 2, a PR of its own** — "What a player keeps goes with them, in Drive
  or in the browser". The page, Google's sign-in and one new endpoint.

Two PRs, because every find taken before slice 1 is live is one whose taker
nobody recorded, while slice 2 waits for a Google client secret that only the
operator can create. No open issue covers either.

**One session leads both.** It builds slice 1 on this branch and starts one
subsession, which builds slice 2 on `claude/cube-keeping-8EhGS` off `main`, with
this plan as its brief. The lead reviews that PR, answers for it, and is the one
the operator talks to.

**Where the two meet, slice 1 has the say**, and slice 2 merges it in as soon as
it is pushed:

- `account.ts` `erase` and `POST /forget`: slice 1 sets the order (the server
  first, Drive after) and the session it sends; slice 2 only widens what is
  deleted in Drive.
- `answer.ts`: slice 2 adds a route and touches no other.
- `privacy.md`: slice 1 writes "What is public" and "Deleting it"; slice 2
  writes "Signing in to the cube with Google" and "In your browser".

There is one preview Worker for both slots, so the two are tried on the preview
in turn, slice 1 first.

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

## Slice 2, in full

### Writing to Drive days after a sign-in

Google's token lasts about an hour, and a new one in the browser takes a click
and a window. So the page keeps a refresh token, **in the player's browser and
nowhere else**:

- **Signing in asks Google for a code**: `response_type=code`,
  `access_type=offline`, `prompt=consent` (which is what guarantees a refresh
  token) and PKCE, so that a code is of use only to the page that asked.
- **`POST /google`** on the Worker takes `{ code, verifier }` or `{ refresh }`,
  adds the client secret, and answers with what Google gave. The redirect
  address is made of the caller's origin, which must be one of `ORIGINS`. It
  stores and logs neither token.
- The refresh token is kept beside the identity (`stored.ts`), never in a
  section and never in Drive. Signing out drops it; deleting the data revokes it
  at Google.
- **Google turning it down** (`invalid_grant`: access withdrawn, or six months
  unused) drops it and leaves the player signed in, with everything kept in the
  browser until their next sign-in. The account window says so.
- Players signed in today have none, and are in that same state until they next
  sign in.
- **The code must stay out of the visit statistics.** It comes back in the
  address's query, which they record, where today's token comes after a `#`,
  which they do not. First try whether Google honours `response_mode=fragment`;
  otherwise `/cube/signed-in` goes uncounted.
- `GOOGLE_CLIENT_SECRET` joins `CUBE_SECRET` in the `--secrets-file` of both
  `deploy.yml` and `preview.yml`. A changed secret has to change the bundle hash
  that `deploy.yml` skips by, or the Worker would never get it.

### One way of keeping things

- **A new `cube/features/keeping`** holds sections, each with a name, a schema
  and a rule for merging two copies. The map is a union of its rows, as `import`
  has it already. The map and run switches carry when they were set, and the
  later wins.
- **Everything is filed by whose it is**: a public ID, or nobody while signed
  out. `openAtlas` and `storedSwitch` keep their callers and read and write
  through it, following the account as it changes.
- **A new IndexedDB database**, since `openKept` opens version 1 only. The old
  `cube-map` is taken in once, as the signed-in player's, or as nobody's, and
  then deleted. It may hold several players' walks mixed together, which nothing
  can tell apart.
- **Signing in** reads Drive, merges in what the browser has of that player and
  of nobody, empties nobody's, and writes back.
- **While signed in** it writes to Drive a few minutes after a change and when
  the page is hidden, each time reading and merging first, so that two devices
  never drop each other's walks.
- **Signing out** writes once more and then clears that player's things from the
  browser. If the write fails they stay, filed under the player and unseen by
  others.
- **In Drive** it is one file, `kept.json`, packed by `shared/console`'s `pack`
  and beside `cube.json`. `drive.ts` is split into reading, writing and emptying
  the folder, and "Delete my data" empties all of it.
- The portals' cache (`portals-near.ts`) stays outside: it is worked out from
  the seed and is nobody's.

### Words, and what the operator sets up

- `privacy.md`: what the folder holds, the refresh token and where it lives,
  what the browser keeps signed in and signed out, and the date.
- `docs/cube-payments/plan.md`: drop the bullet on the map, and correct §
  "Risks" on refresh tokens.
- **The operator** puts the client secret from Google Cloud into the GitHub
  secret `GOOGLE_CLIENT_SECRET`, and checks that the consent screen is
  published: for an app in testing, Google ends refresh tokens after 7 days.
  Until then slice 2 can be built and tested, but not tried with a real Google
  account.

### Tests

- Merging: the union of two maps, the later switch, a copy that does not parse.
- Filing: one player never sees another's; nobody's joins the first to sign in
  and is then empty; a failed last write survives signing out.
- `POST /google` against a fake Google: both ways in, a refusal, an origin not
  on the list, and nothing of either token in the log.
- Drive: the folder emptied whole; a write that merges what another device
  wrote.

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
  walked later waits for the next sign-in. **Assumed: a.** Slice 2 is built this
  way unless the operator says otherwise.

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
- **`keeping`** is one store with a second copy behind it, in place of a local
  and a Drive version of each thing kept.

## Decided against

- **The taker in the public entry**: it would publish where each player has
  been, for no reader.
- **The key's mark kept beside the public ID on the server**: it would cover
  every deletion, and let whoever holds the secret get from a Google account to
  an ID.
- **Deleting ledger rows outright**: pages and the nightly copy would never hear
  of it, and `keeping` would refuse the copy as a loss.
