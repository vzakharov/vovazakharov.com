# The cube's beings: a mannequin set alight

The lead's memory for a `/carte-blanche` run. Lead session
`session_016Z4TKmf9KSe3Ceu91VpVF5`, branch `claude/cube-beings-9eppm0`, every
agent on Opus, readers on Sonnet. No merge to `main`: a preview slot is enough.

## The operator's words

The brief, the questions asked and answered, and every steer since are verbatim
in `docs/remove-before-merging/cube-beings-9eppm0/operator-words.md`. A new one
is quoted there, in a commit of its own, before anything changes for it.

## Design

- **One Durable Object holds the world**: `LiveCube` (already a SQLite class,
  `getByName('cube')`) gains wallets, rooms, inventories, changes and beings
  beside its sockets. The fine, the match and the ignition are one transaction,
  and a kill needs live positions; two objects would need a protocol between
  them. The `ACCOUNT` object stays one per Google account.
- **One socket carries everything**, open on every floor and the island from the
  walk's start: a `hello` with the session and the ledger's `seq`, commands
  answered by id, and events (presence, a change, the wallet, a death). HTTP
  stays for `/session`, `/forget` and `GET /ledger`.
- **The session is kept in the browser**, 30 days, renewed by each hello:
  otherwise nobody returning is known in time to be shown their death. Checked
  with `crypto.subtle.verify`, never `===`.
- **One ledger, held in two places.** Everything lasting — a matchbox taken, a
  room sold and to whom, a mannequin out or settled, a player's balance and what
  they carry — is an `Entry` about one thing, with a `seq` that grows with every
  write. The object keeps them in one table by what each is about; the nightly
  copies them to the repo; a page starts from the repo's and lays the server's
  over them, and of two entries about one thing the later stands. That is
  `overlaid`, the only place that rule is written. It beat a log of events
  folded per kind, which needed a second mechanism for balances and never stops
  growing. Server-only, because the ledger is public: the day of a player's last
  gift, where they last stood, a death that waits, who a being hunts.
- **What is carried is a count by kind** (`carries: { match: 87 }`), so that the
  uses to come — a match for light in a dark room — spend the same thing the
  same way. `take` adds one match, and a matchbox to whoever has none.
- **`appreciated(base, n)`** in `entities/world` is the one price curve:
  `max(base, round(base · 10⁷ / 8^(n − 2)))`. Room base 100, a match 1, fine 50.
  The floor from which it is flat is then 10 for all three.
- **A being is an occupant of `Rooms`**, moved by the same `move`, sent as the
  same `Presence`, drawn by the same interpolated track as a player, with an
  optional `being` part (its state and since when). Its **course** — a polyline
  through doorways with a time at each point — is a pure function of time, so
  the object samples it every `MOVE_MS` only while somebody watches, and
  otherwise sleeps to an alarm at the course's end. That is what lets it chase
  an offline player for days at no cost.
- **States**: `lit` (runs at `RUN_SPEED` 0.7, screams, flails) → `doused`
  (stands under the shower) → `hunting` (0.34; walking is 0.28) → `lunging` (the
  face, within about a room) → home, as a mannequin settled for good, unburnt.
- **The brain** looks up to three jumps ahead: the few nearest portals, each
  read at the minute it would be reached (families turn every 60 s and
  `portalTarget` answers for any time), scored by floor — the goal, then a
  multiple of 7 from it, then nearness to one. Within a floor, a bounded A\*
  through passages, gaps and doors. Roaming picks a far room on a persistent
  heading. The goal is the shower's floor while lit, the player's while hunting.
- **Floors 1 to 5 have no portals** (`PORTALS.first` is 6), so there it goes
  through the holes: down through a floor's own, up through its landing room's
  ceiling. Finding a hole there hashes 1024 rooms at most.
- **Showers are read from the future**: the schedule is deterministic, so the
  brain picks one that will be running when it arrives.
- **It hunts only who lit it.** An online player's place is their last move; an
  offline one's is kept in SQL. A kill of an offline player is kept as a pending
  death with its pose, sent before anything else at their next hello.
- **The island**: first wave, it waits in the doorway, looking out. Second wave,
  it drops to the sand and comes — else `/cube` with no fragment is a refuge.
- **A balance is never always on screen**: he said that "devaluates the game".
  The inventory opens on `I`, or a button on a touch screen.
- **The strike**: a match picked in the inventory comes up in the hands, and a
  quick stroke of the mouse or finger (or `E` again) strikes it, anywhere. That
  spends it (`strike`), and it burns 15 seconds, lighting a dark room a little
  for whoever holds it. By a mannequin a price tag with the fine appears, and
  holding the burning match to it is the `light`: the fine alone, for a player
  whose struck match can still be burning. Two commands and not one, since most
  matches will light nothing but a room.

Layers: matchbox seeding goes in `features/decor` (it needs the furniture's
place, and features cannot import each other), read by page and server alike.
Mannequin looks stay in `features/happenings` beside `figureAt`. The brain is
`cube-backend/features/beings`. The object's class composes them in
`cube-backend/app`.

## What reading turned up

- `src/cube-backend/entities/presence/model/{live-cube,rooms}.ts`: moves on
  floors under 6 are dropped by `Rooms.move`; the client
  (`pages/cube/ui/ visitors.ts`) connects from floor 6. Both change: the server
  must know a hunted player's place anywhere, but players still see each other
  from floor 7.
- Containers: crate, cardboard-box, barrel, locker, desk, filing-cabinet,
  lab-bench, wardrobe. `furnish.ts`'s unexported `stoodIn` gives
  `{thing, quads}`; the largest upward quad of a crate is its top.
- The pill is the precedent for a press and a hand: `play/model/aim.ts`,
  `body/model/take.ts`, `hands/model/held.ts`; the mesh drops it through
  `mesh.faces(taken)`.
- `walker` swings by a clock, not by distance: `sin(seconds · 6)`. Running needs
  a gait driven by distance covered.
- Room cues are fire-and-forget and cannot move, so the scream needs a new
  `Soundscape` handle (looped source, movable panner). `utter` and `voiceOf`
  make the voice; `levelled` normalises, so loudness is set at playback.
- No workflow is scheduled today. A `schedule:` on `deploy.yml` would publish
  all six sites, since its gate defaults to `all`.
- The preview Worker is shared by both preview slots.
- Capture scripts run their own `next dev` on a free port, whose origin the
  Worker refuses; a page-against-Worker test needs port 3000 and `wrangler dev`.
- A second Drizzle schema needs `migrations-codegen.ts` extended.

## Rules for every builder

- Start no sessions: five at once is the operator's ceiling, and the five of you
  are it. Subagents are fine, on Sonnet where the work is simple enough for it
  (reading, searching, mechanical edits, running gates); name the model in every
  `Agent` call.
- Your branch is your own, off `claude/cube-beings-9eppm0`. Never open a PR,
  never push to another branch, never edit this file: it is the lead's.
- Work and write in English. Push every step that passes the quick gates over
  what you changed: `pnpm lint:files <files>`, `pnpm typecheck`, `pnpm test`,
  `pnpm type-overlap`, `pnpm check:masd`, `pnpm masd:clusters`,
  `pnpm check:cycles`, `pnpm check:poison`, `pnpm lint:fsd`,
  `pnpm format:check`. Run them side by side, one `typecheck` at a time and
  never beside a build. `knip` names exports waiting for another package until
  the wave is merged: yours must each name who will read it.
- Before you report: `/dry`, then `/tend-prose`, over your own diff. Not
  `/five-percent` or `/finalize`.
- `src/cube/CLAUDE.md`'s four rules hold: nothing authored, the same for two
  players at one place and moment, every random number rolled, and the world
  changed only by purchase.
- No lint suppression, no outside service, no file over 400 lines.
- A seam below is a contract. Where it proves wrong, say what you need in a
  message to the lead's session and go on with your best reading.
- Anything drawn is looked at before it is called done: frames through a
  `*:cube` capture script, one round of your own corrections at least, the
  telling ones committed as JPEGs under
  `docs/remove-before-merging/frames/<package>/`.
- **Merged is not wired**: end with your work plugged into the page, or name the
  exact seam the lead wires.
- Report once, by `send_message` to `session_016Z4TKmf9KSe3Ceu91VpVF5`: branch,
  head, what is built, what is left, what you need changed outside your files.

## What already stands for all of them

- `src/cube/shared/backend-protocol/{presence,world,ledger}.ts`: `COMMAND`,
  `DENIALS`, `NEWS`, `DEATH`; `ENTRY`, `Ledger`, `overlaid`; `BEING` on a
  `PRESENCE`.
- `src/cube/pages/cube/lib/world-link.ts`: `WorldLink`, the page's end of it
  all. `world` makes the real one; everyone else takes it, or one of its parts,
  as an argument, and tests against a stand-in.
- `@/cube/entities/world`: `Altered` / `alteredBy` / `UNALTERED`, `Purse` /
  `purseOf`, `priceOf`, `matchboxPriceOf`, `fineOf`.
- `@/cube/features/happenings`: `mannequinIn` (who stands in a room now, the
  settled ones included, and the `beat` to settle them by), `showerIn`,
  `SHOWER_FLOOR`, and `happening`'s `mannequins`.

## Packages

- **world** — `src/cube-backend/**` but for `features/beings`, `backends/cube/`,
  `src/cube/features/account/`, and on the page `ui/use-account.ts`,
  `account-dialog.tsx`, `sale-offer.tsx`, the socket half of `ui/visitors.ts`,
  the copy about money.
  - The object: `LiveCube` moves to `cube-backend/app`; Drizzle tables for the
    ledger's entries, the day of the last gift, the last whereabouts of a
    signed-in player and a death that waits; every command one transaction.
    Sessions of 30 days, verified and renewed at `hello`.
  - 100 cubles at the first `hello` of a UTC day to a balance of 400 or less, 15
    times in any 30 days.
  - `light` checks, in this order: signed in, alive, standing in that room or
    one next to it, `mannequinIn`, a match of theirs still burning, `fineOf`
    covered; then it takes the fine, writes the room's `mannequin` entry with no
    beat, and calls `Beings.ignite`.
  - `Rooms` carries beings on every floor and lets a page watch every floor;
    players still see each other from floor 7 and hear from floor 6.
  - The page: one socket from the walk's start, on the island too; `WorldLink`
    over it; `Altered` into the mesh (rooms anybody bought), `goingOn` and
    `lotSign` — a room somebody else bought says so on its board.
  - `cubles` everywhere at the new rate; `giveCubles` through `free`, answered
    on the preview alone.
- **brain** — `src/cube-backend/features/beings/`. Pure modules first, then a
  `Beings` that keeps its rows in the object's SQL and plugs into `LiveCube`
  once `world` is merged. The seam is `Beings` and `Reach` in
  `src/cube-backend/app/live/beings.ts`; a feature cannot import from `app`, so
  it declares its own types, which those satisfy, and takes `showerIn` from
  `Reach`.

- **looks** — `src/cube/features/happenings/model/{figures,shower}.ts` and new
  files beside them, `src/cube/pages/cube/lib/{figures,visitors}.ts` and the
  drawing half of `ui/visitors.ts`, `src/cube/scripts/` for its captures. The
  shower; a gait by distance covered, walking and running, for players and
  beings; flames, flailing, char, steam; the face. One entry for the page: a
  body's quads from its track, its gait and its `being`.
- **hands** — `src/cube/features/decor/` for where a matchbox lies,
  `src/cube/features/player/{play,body,hand,hands,input}/` for taking it, the
  match and the strike, the inventory's UI on the page.
- **sound** — `src/cube/features/{sound,voice}/`, `shared/lib/acoustics.ts`. A
  source that follows a body: the scream and the fire; the shower; the strike,
  the flare, a match that does not catch; the lunge's stinger; running
  footfalls.
- **death** — `src/cube/features/player/scene/`, `pages/cube/lib/start.ts`: the
  dying scene, the way back (nearest bought room, else the beach), a death that
  waited. Starts once `looks` has its face and `hands` is out of the player's
  files.
- **ledger** — `GET /ledger`, the nightly workflow and `ledger` branch, baking,
  folding, the privacy policy. Starts once `world` keeps its entries.

## Team

> don't start _too_ many subsessions, ideally 5 is the ceiling, otherwise we'll
> run out of 5-hour quota too fast

> no, subagents are fine (esp. if they are simple enough to be run on Sonnet), I
> meant 5 top-level ones

So five sessions at once, and a builder may start subagents. `death` and
`ledger` wait for a session to finish and be archived.

| Package | Branch                     | Session                            | State                                                               |
| ------- | -------------------------- | ---------------------------------- | ------------------------------------------------------------------- |
| world   | `claude/cube-beings-world` | `session_016Z4TKnxLhxiAWGpEr3D5Yy` | skeleton read at `22dc9d5e5`, unmerged until matches are counted    |
| brain   | `claude/cube-beings-brain` | `session_016Z4TKmeT9R8NVbAvJTvmSb` | pure modules pushed, waits for `world`'s skeleton                   |
| looks   | `claude/cube-beings-looks` | `session_016Z4TKp4TaHfmEx2j7GYVZK` | in flight                                                           |
| hands   | `claude/cube-beings-hands` | `session_016Z4TKpXjewX9qrDK8Msyak` | in flight                                                           |
| sound   | `claude/cube-beings-sound` | `session_016Z4TKqBvaEqH62j69xb8qc` | merged at `250992a4e`; the scream's voice waits for his pick of six |

## DRY notes

- One price curve for rooms, matchboxes and fines; one presence channel and one
  track for players and beings; one `figureAt` for every mannequin; one ledger,
  overlaid one way, for the repo's and the server's alike; one schedule for
  showers, asked by the page for now and by the brain for later.
- Not shared: the brain's A\* and the doorways' breadth-first search, which
  reads native passages only and stops at a dozen steps.

## Built, in flight, left

- Built: this plan; the foundation (`af7e584c4`); the bathroom on 13, the attic
  on 43, the board's grid put right.
- In flight: the first wave — world, brain, looks, hands, sound.
- Seams the lead wires, or sees wired:
  - a being's `id` is made from its home room and beat, not the moment it is
    lit: its voice is rolled from it, and a mannequin lit twice has one voice;
  - the scream carries 14 rooms and a page watches 3: a being is sent to
    everyone on its floor within that reach, which is the server's to say
    (`Rooms.show`), as a page asking for hundreds of rooms by key would not be;
  - `looks`' gait takes the place of `gaits()` in
    `pages/cube/lib/bodies-near.ts`;
  - `gift` is raised on a `welcome` that has one, `kill` by the dying scene;
  - `hasMatchbox` in `live-cube.ts` takes `hands`' function;
  - `pages/cube/ui/walk.ts` is at 399 lines of 400.
- Left: death, ledger, then the second wave (the island, the board's zones).
- The muthur sync offer (one commit behind) has not been made yet.
