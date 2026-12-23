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
- **States**: `lit` (flails on the spot for 4 s, then runs at `RUN_SPEED` 0.7,
  screaming) → `doused` (stands under the shower) → `hunting` (0.34; walking is
  0.28) → `lunging` (the face, within about a room, at 1.6: nobody outruns it,
  though they may go on moving) → `homing`, on foot, the soot fading on the way
  → a mannequin settled for good where it stood, unburnt.
- **The brain** looks up to three jumps ahead: the few nearest portals, each
  read at the minute it would be reached (families turn every 60 s and
  `portalTarget` answers for any time), scored by floor — the goal, then a
  multiple of 7 from it, then nearness to one. Within a floor, a bounded A\*
  through passages, gaps and doors. Roaming picks a far room on a persistent
  heading. The goal is the shower's floor while lit, the player's while hunting.
- **It may wait two minutes at a portal for a better floor behind it.** Going
  through whatever is open instead takes nearly twice as long to water: a median
  of 204 s against 118 from floor 7, 225 against 198 from floor 10. A burning
  one spends the wait dashing to rooms around, for circles before the door
  looked like a fault to the operator; a hunting one stands.
- **The attack is one motion.** The dying scene takes the being over from where
  it is drawn at the contact and brings its face on at the pace it had; a scene
  with an approach of its own drew it closer, back, and closer again.
- **Floors 1 to 5 have no portals** (`PORTALS.first` is 6), so there it goes
  through the holes: down through a floor's own, up through its landing room's
  ceiling. Finding a hole there hashes 1024 rooms at most.
- **Showers are read from the future**: the schedule is deterministic, so the
  brain picks one that will be running when it arrives.
- **It hunts only who lit it.** An online player's place is their last move; an
  offline one's is kept in SQL. Nobody away is lunged at, so a death waits only
  for whoever left in the middle of one: kept with its pose, it is sent before
  anything else at their next hello.
- **One death does not clear the others' debts.** The hunter that had its quarry
  walks home; every other fire of theirs wanders its floor until they are on it,
  or on any floor portals lead to, which the operator called their reach. He
  took floors 1 to 5 for out of a hunter's reach, but one already hunting climbs
  to them by the holes; whether it should is his to say.
- **The island**: first wave, it waits in the doorway, looking out. Second wave,
  it drops to the sand and comes — else `/cube` with no fragment is a refuge.
- **A balance is never always on screen**: he said that "devaluates the game".
  The inventory opens on `I`, or a button on a touch screen.
- **The strike**: one press of `E`. Anywhere it spends the match (`strike`),
  which burns ten seconds and lights a dark room a little for whoever holds it;
  by a mannequin, under a price tag with the fine, it sets it alight (`light`)
  as well. A burning match is thrown away once it has lit something, or at the
  end of its ten seconds, or with `X`, which puts an unlit one back in the box.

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
- **death** (`looks`' session) — `src/cube/features/player/scene/`,
  `pages/cube/lib/start.ts`, a new file beside `ui/walk-outside.ts`.
  - The scene: the being that has hold of the player is in front of the camera
    whichever way they looked, level, and its open mouth comes on until it fills
    the frame («zooming maximally»); then black. `kill` is raised at the
    contact.
  - The way back: the nearest room they bought, by floor first and then by rooms
    across it, stood in as `arrivedOn` stands; owning none, the game from its
    start, asleep on the sand. The URL's address is the new place's, not the
    place of death. `risen` is sent once the scene has been watched through.
  - A death that waited is the first thing seen: a browser holding a session
    waits for its `welcome` before the start menu, no longer than a few seconds,
    and plays the scene at the death's own pose.
- **ledger** (`world`'s session, after its three small items) — `GET /ledger`;
  the nightly workflow, which commits the server's entries to a `ledger` branch
  and publishes nothing; the build baking that file into the page in place of
  `NOTHING_CHANGED`; a `hello` that names the baked `seq` and is answered with
  what is later alone; the privacy policy. The object keeps every entry: a copy
  in the repo is no reason to forget one, and dropping them would make the
  repo's branch a database. A `schedule:` runs from the default branch only, so
  until the merge it is proven by a dispatch.
- **rehearsal** (`brain`'s session) — the whole chain in a browser against a
  local Worker, and what it shows to be wrong: whom a being hunts, told to the
  page so its head follows them, then an evening's play as a script.
- **standing still** (the lead, built) — on his word of the 23rd, his notes 1
  and 2:
  - one waiting for a portal runs about the rooms around it, neither to its door
    nor away from it, and goes to it only for its minute, a hunter too;
  - a hunter does not lunge at a quarry that stands still. It comes to just
    short of a lunge, in sight where the walls let it, and stands, faceless; the
    first step they take sets it off. Turning the head is no step: seeing it
    there and not daring to walk is the point;
  - so nobody is killed while away but by a lunge that had begun, and whoever
    comes back with no address in the URL starts where they stood. An address
    still leads where it says, or no link would work for a hunted player.
- **matchboxes** — his notes 3 and 4. A matchbox is a thing of its own, a weapon
  with ammunition:
  - found with 1 to 10 matches in it; loose matches are found apart, one to
    three, and go into a box, 40 to a box at most, so without a box they cannot
    be taken. What lies in a room is the same to everybody;
  - each is painted by its own roll, named by the room it was found in, and
    keeps it for good: its room is its identity, so a rarity can be read off it
    later with nothing stored;
  - keys 1 to 9 take out the boxes in the order they were found, the same key
    puts the one in hand away, and `X` goes. The row of them shows at a press
    and fades; how many matches are left is said in the inventory alone, "the
    matchbox is closed after all";
  - an empty box stays, to be filled. A find costs its matches at the price of
    one each;
  - the ledger's new shape comes with a migration of its rows, not a reset of
    the preview: a row in the old form stops the server's object from waking at
    all, `/reset` included, and he keeps his room, his balance and his hunters.
- **sins** — his word. Every fire one has lit and not yet died of is a sin to
  atone, wandering ones included; dying of one atones for it. The server counts
  them, the menu and the inventory say how many, and nothing says where they
  are: during a walk the scream and the footsteps stay the only warning. What
  adds a sin wears a price tag of its own, which names the sin beside the
  cubles.
- **your rooms** — the menu lists the rooms one owns, each a live picture drawn
  by the game's own renderer from where one would arrive, and a press goes
  there. The fare is a tenth of what that room costs, by the one curve: 9 cubles
  from floor 10 down. A day's gift buys eleven, a hunter needs minutes to come
  after, so a trip is worth it and not free of thought. The server charges it,
  and refuses while a hunter stands by: going is a step, and a step is what it
  waits for. One flat fare was beaten by floors 6 to 9, where a room is worth
  thousands.
- **island** — a hunter follows whoever lit it out of the cube. Starts once the
  walk home is merged, since both change the same course. Decided:
  - it drops from the doorway to the sand and walks straight at them, round the
    cube's shell, at the paces it has indoors, lunge included;
  - it cannot swim, so it walks on along the bottom, under the water, and comes
    up from below: deep water is no refuge, and a head going under is worse than
    one keeping its distance;
  - a player's move out there carries where they stand on the island, kept in
    SQL like a room's pose, so the offline chase and the death that waits hold
    there too;
  - only beings are sent to an eye on the island, not other players: whoever
    wakes there wakes alone;
  - the outdoors gets one layer of figures, lit by the sun and casting on the
    sand, drawn from the same pieces as indoors, and the dying scene plays on it
    unchanged; the walk home begins with the climb back in.

## Team

> don't start _too_ many subsessions, ideally 5 is the ceiling, otherwise we'll
> run out of 5-hour quota too fast

> no, subagents are fine (esp. if they are simple enough to be run on Sonnet), I
> meant 5 top-level ones

So five sessions at once, and a builder may start subagents. `death` and
`ledger` wait for a session to finish and be archived.

| Package                 | Branch                          | Session                            | State                                      |
| ----------------------- | ------------------------------- | ---------------------------------- | ------------------------------------------ |
| world, ledger           | `claude/cube-beings-world`      | `session_016Z4TKnxLhxiAWGpEr3D5Yy` | merged at `c0d844900`; archived            |
| brain, rehearsal        | `claude/cube-beings-brain`      | `session_016Z4TKmeT9R8NVbAvJTvmSb` | walk home merged; simulating the new rules |
| looks, death            | `claude/cube-beings-looks`      | `session_016Z4TKp4TaHfmEx2j7GYVZK` | death merged at `ffe33a9c2`; archived      |
| hands                   | `claude/cube-beings-hands`      | `session_016Z4TKpXjewX9qrDK8Msyak` | merged at `80d714178`; archived            |
| sound                   | `claude/cube-beings-sound`      | `session_016Z4TKqBvaEqH62j69xb8qc` | names merged at `b6c5b012e`; done          |
| matchboxes              | `claude/cube-beings-boxes`      | `session_016Z4TKpXDAjw8q9uwokudzo` | labels pushed at `53191ba16`; going        |
| bought rooms on the map | `claude/cube-beings-bought-map` | a subagent of the lead's           | merged at `197dae0c5`                      |
| cubles being spent      | `claude/cube-beings-spent`      | a subagent of the lead's           | going                                      |
| your rooms              | `claude/cube-beings-rooms`      | `session_016Z4TKp6iWNkAS7mPG2T87q` | going                                      |
| sins                    | the lead's own                  | the lead                           | going                                      |

## DRY notes

- One price curve for rooms, matchboxes and fines; one presence channel and one
  track for players and beings; one `figureAt` for every mannequin; one ledger,
  overlaid one way, for the repo's and the server's alike; one schedule for
  showers, asked by the page for now and by the brain for later.
- Not shared: the brain's A\* and the doorways' breadth-first search, which
  reads native passages only and stops at a dozen steps.

## Built, in flight, left

- Built and wired, on preview slot 1 since `a34b5d52c`: the server holding the
  world, the gift, finds, the match, the inventory, the fine; the mannequin that
  burns, runs, is put out on 13, hunts and kills, offline too; its looks, gait,
  voice and sounds; rooms' numbers.
- Decided while wiring:
  - the map shows players and no beings: a hunter on it would be a warning, and
    the scream and the footsteps are the warning;
  - one room in 16 holds a match, on every floor: at one in 60 Vova walked past
    most without seeing them;
  - a phone that says a name says that of whoever holds the receiver, in one
    call of five; line, voice and timing are the same for everyone, and signed
    out there is a hole where the name would be. One fixed name for all would be
    a stranger's to nearly everybody;
  - every refusal's line is in one place, `denials`, whichever hand it is said
    to;
  - the page keeps a being anywhere within its own floor's reach of the server,
    and a player only in the rooms it watches.
- Merged since: a room's number on its sale sign, in three rows where it is
  long; a ringing phone that can be picked up and says your name; the dying
  scene; erasing that ends every session; the nightly ledger, unproven on GitHub
  until the live server answers `GET /ledger`.
- **The whole chain has been played live**: the operator lit a mannequin on the
  preview and was killed by it, on 23 December.
- On his word after that: a match offers itself to anyone and asks for an
  account at the press; `cube.resetWorld()` empties the preview's world
  (`POST /reset`, 404 on the live Worker), which keeps the accounts, so whoever
  was signed in still is.
- A shower is usually 3 to 10 seconds' run from a mannequin lit on floor 13, so
  the run is over before it is looked at. The finder now picks the stretches
  when the nearest is 15 to 30 away; whether the game itself should have showers
  rarer is his to say.
- His notes after a second evening's play are all in: a match thrown away once
  it has lit something, seconds of flailing on the spot, a lunge one may still
  walk in, the attack as one motion, the walk home after a kill.
- **Rooms are called by words**, a number spelt as the phones spell their names,
  with `NEXT_PUBLIC_CUBE_ROOMS` to have the numbers back. The preview bakes no
  ledger into its build, so its world is its server's alone.
- **The rehearsal is merged** at `fb8fa0826`: `pnpm rehearse:cube` plays the
  match, the fire, the run through portals, the shower, the hunt and the kill in
  a browser against a local Worker, awake and with the tab shut; its frames are
  in `docs/remove-before-merging/frames/rehearsal/`. 75 hunts a floor, worked
  out without a picture and before the flail and the faster lunge, all ended in
  a kill; medians from light to water, then from water to kill, in minutes:
  floor 6 1.6 and 2.9, floor 10 4.1 and 14.4, floor 20 4.2 and 5.6, floor 30
  10.6 and 11.4. A follower three seconds late at every door keeps up in 72
  of 75.
- Since `aa64c2c28`: whoever leaves with a hunter after them comes back to the
  very spot, whatever floor they cheated to; the other fires wander after a
  kill; a death that brings one to a room of theirs says so. The operator had
  taken his own room for a random place. A death that waited shows the killer
  once, though it has gone home to that very room since.
- In flight: the rehearsal brought up to these rules, a film of the new attack.
- **What comes and goes in a room stays as it is.** A room that kept its
  mannequin was begun on a remark of his and stopped on his word. The mannequins
  standing among the furniture of eleven floors, which no match lights, are his
  to decide on too.
- The cube board has a zone for all of it
  (`src/cube-board/app/config/cube/beings.yaml`) and lives at
  https://claude.ai/artifact/36hwvhrv4tJFqw8GiqGoeC, the older copy being on an
  account this one cannot open. New frames go there as they land; its live edits
  are folded in by `pnpm board sync` before it is updated.
- A preview worth keeping is a pre-release, since a slot keeps only its last
  build: `cube-beings-1` (`a34b5d52c`, the fire) and `cube-beings-2`
  (`61d2226be`, the dying scene), each with its frames. The next is his to name,
  or the next thing worth showing.
- Where to try it: https://claude.ai/artifact/NnLRQiSr3DTssvyaDsCDF2 opens a
  room of a cheap floor with a match, a mannequin and a portal about to lead to
  13, off a timetable computed a day ahead by the server's own brain
  (`tmp/find-runs.ts`), which every change to how a being runs makes stale.
- Left: the island (second wave), the vet, the PR.
- `check:masd` is red on `happenings/staging`, which waits for his word on a
  `masd-disable promotion` marker.
- The muthur sync offer (one commit behind) has not been made yet.
