# The cube's beings: a mannequin set alight

The lead's memory for a `/carte-blanche` run. Lead session
`session_016Z4TKmf9KSe3Ceu91VpVF5`, branch `claude/cube-beings-9eppm0`, every
agent on Opus, readers on Sonnet. No merge to `main`: a preview slot is enough.

## The brief, verbatim

> (but Opus, not Fable -- Fable isn't on 5.6 yet), most of it preparatory for
> the "main event"
>
> 1- shower happenings on the bathroom floor (13 -- it's bathroom right?)
>
> 2- holdable inventory for logged in users
>
> 3- one item, a matchbox with 100 matches, found rarely in crates and other
> such relevant places (see which ones fit)
>
> 4- the items are seeded like happenings, but they disappear from where they
> were stored once taken (hence this is the first "player changes the world"
> thing we're going to have)
>
> 5- cubles become /100 their current value (i.e. 100 cubles = 1 usd, roughly)
>
> 6- a logged in user gets 100 cubles at every first showup on a day, summing up
> to max. 500 total
>
> 7- taking a matchbox costs 10 cubles on lower floors (beneath the same
> threshold where we have fixed room cost), more on higher ones. The "top floor
> stuff more expensive" appreciation mechanic should be abstracted/DRY-ed out.
>
> 8- riding along, the lowest price of a room falls to 100 cubles (instead of
> 5=500 currently), but not on the same floor as now, but where the original
> formula would make it 100.
>
> 9- the player can die: "dying" brings you to the beginning of the game (from
> the starting sequence), OR your closest purchased room, if any.
>
> now, the main event:
>
> the player can light up a manequin with a match, incurring a fine for this
> (but the game must check whether their balance is enough, so it's not
> "post-fine" but "pre-fine", so to speak). The fine amount is to be discussed,
> but I imagine something like several tens on lower floors, appreciated
> respectively.
>
> The lighting-up mechanic should be simple: you see the match, make a
> scratching motion on a matchbox (the fact that you have never actually picked
> up a matchbox being an intentional bug-feature).
>
> The manequin starts burning. Not graphically, I imagine an almost
> papier-mache-like, discretely-colored flame props on its upper part, not
> smoothly running but, again, cartoon-like.
>
> It starts screaming (using our existing voicing mechanics) and flailing its
> hands in the air, as it starts running (with the same speed as the player).
> Running is animated (the animation should also be applied to other players'
> running in multiplayer, which I think is now not, but just faster walking).
>
> It runs as follows: randomly (but not like Brown's motion) if no open portal
> is around, to the portal if there is one. The player can follow it (which is
> part of why one would want to do that at all). Once across the portal, it
> repeats, and so on, until it finds floor 13, and the shower happening, under
> which it stands and extinguishes.
>
> The game must trace several jumps ahead, but not overdoing it, aiming to get
> either to 13 directly, or to any floor whose difference with 13 is divisible
> by 7 (cf. jumping probabilities).
>
> Once this is done, it starts following the player, its upper part
> non-graphically burnt, at slightly-higher-than-walking speed, until it reaches
> and kills him. Likewise, it can project several portal jumps ahead, in the
> same fashion.
>
> The player being offline doesn't stop them from being chased this way: the
> being's motions (I suggest reclassifying happenings as "beings" once they
> become part such, more active, part of the game) are tracked on the server, or
> rather in a Durable Object, so nothing can stop it (at least for now). Once
> the player is killed, it returns to its original position as a manequin, and
> stays there. Its charring doesn't stay (so we don't have to remember this).
>
> The killing should be scary, with a frightening face appearing on the
> mannequin's face (which was blank throughout) just moments before it contacts
> the player.
>
> If the player is offline at the moment of killing, the first thing they see
> when they "return" is the dying sequence -- so they can't just sit out the
> jumpscare.
>
> The mannequin being turned into a being is the second thing (besides the
> matches) that change the state of the world. Both have to go through the flow
> we discussed: first in cloudflare, synced to repo during the nightly.
>
> Movements etc. of the being should be DRY compared to how we track movements
> of the player.

## Questions asked, and what is built until he answers

1. **Where the showers are**: the bathroom stood on 43 and the attic on 13 when
   this run began. Answered: on 13 (below).
2. **Fine**: 50 cubles from floor 10 down, appreciating as rooms do.
3. **The day's gift**: asked as a lifetime total of 500, answered otherwise
   (below).
4. **Browser wallets are dropped**, balances and rooms move to the server, and
   `cube.giveCubles()` answers only on the preview Worker.
5. **The "bug-feature"**: the match is in the right hand and the box simply
   appears in the left. Asked with "a matchbox with matches left"; answered
   below.

He never saw the first asking, which went out in the middle of a turn: what he
is to answer goes at a turn's end.

On the money, the wallets and the matches:

> > The 500 cubles of daily gifts is a lifetime total per account, not a cap
> > that refills as you spend
>
> not sure I understand, but I think the mechanics is pretty simple: every new
> logon on a day, if balance <= 400, balance = balance+100. am I missing smth?

> > Wallets kept in the browser go away. Balances and rooms move to the server,
>
> yes; to the server and, on sync, to the repo. The
> taking-it-from-repo-or-if-overriden-by-server (for any thing held in both)
> part should be DRY

> > you need a real matchbox with matches left
>
> no need for "matches left" -- the matchbox is closed after all

Then, on being told what was made of it:

> > There are plenty of rooms down there, so I see no harm unless you do.
>
> yeah, this is, in a way, to encourage building and "expanding" your rooms
> (buying adjacent ones etc.).
>
> we can introduce something like "no more than 15 replenishments a month), so a
> person who's been playing for two weeks straight is encouraged to top-up for
> real this time

> > under each player's anonymous ID
>
> "pseudonymous", if I remember correctly; your predecessors were quite set on
> not calling them anonymous :)

> > Matches: there's no count anywhere
>
> hm; not, not really. you pick a match, you have exactly one match. You pick
> 100, you have 100. Every time you spend it, it depletes. (Later on we'll add
> more "spending" mechanics, the most obvious being providing light for a short
> time in a dark room)

To the `hands` session, first on whether a matchbox lies in view or is hidden in
what it is found in, then on what is in it:

> hmmm, I wonder if we want the match to be visible from the outside. there are
> arguments both pro and con. If visible, it can hypothetically lie on any
> surface, not just crates

> > and nobody has to open 190 crates
>
> well that's part of the "fun". But maybe you're right, at least to start with
>
> when taking the matchbox, the player should open it and see just one match
> inside. From then on (whenever a player has a matchbox), they will be seeing a
> single match instead of the matchbox, wherever the matchbox would be seen
> otherwise/for others

And on how a match is taken out and lit:

> how do you envision the "taking the match out" mechanics to work? also, there
> should be a clear (but unobtrusive) indication of the "price" somewhere

> no, I think we should have an inventory of sorts. You open it, pick the match,
> it appears in your hands. You can always light it up (it will slightly light
> up a dark room, too); but if you're in the vicinity of a mannequin, a price
> tag appears.

On the fine, asked whether 50 is right:

> let's artefact this with some dials; same for room price (all in one artefact)

The page is https://claude.ai/artifact/Q6rTu2Dz134FjB2qhZjDzN, its source
`docs/remove-before-merging/cube-beings-9eppm0/price-dials.artifact.html`. Its
answer:

> match: 1 (I forgot I planned a full matchbox first), the rest checks out
> nicely I think

So a find costs 1 cuble on the deep floors and not 10, that having been a
hundred matches' price; rooms and the fine stay as built, all three on the whole
of the one curve, though a fine on half the rise was recommended to him.

So:

- **The gift**: at the first logon of a UTC day, 100 cubles to a balance of 400
  or less, 15 times in any 30 days. Any 30 days and not a calendar month, or
  somebody who starts on the 20th plays four weeks on gifts.
- **Matches are counted, the box is not looked into**: what a player carries is
  so many of a thing, matches being the one thing there is; striking one spends
  it, wherever that is. The count stands in the inventory.
- **A find is one match.** The first a player takes is a matchbox, opened in the
  hand on a single match, and the box is theirs from then on; to whoever has a
  box, every other lies as a single match. So the box is carried beside the
  matches (`carries: { matchbox: 1, match: 3 }`) and never spent, and what
  somebody else sees lying there is still a matchbox.
- **One ledger**: everything held in both places is one kind of entry, overlaid
  one way (§ "Design").
- **A public ID is pseudonymous, never "anonymous"**, in the copy, the privacy
  policy and here: anonymous is only what is left once a player deletes their
  key.

On floors 13 and 43, with the board's grid of floors attached:

> 13/43: so this cube board part is outdated?

> was there any reasoning for swapping them?

> I feel like floor 13 would make more sense here, symbolically so to speak, you
> know?

The attic on 13 had been his own pick in the portals' PR, #290 («where what is a
pity to throw away is carried, over every house on the street»), the bathroom
going to 43 for want of its place. So the two trade back: the **bathroom is
13**, the attic 43, the garage stays on 7. The floors a multiple of 7 away are
then 6, 20, 27, 34, 41, 48, 55, 62 — 6 being the first floor with portals, where
random jumping gathers most, so a mannequin lit near the top is one likely jump
from its shower with a player still behind it.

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

| Package | Branch                     | Session                            | State                                                            |
| ------- | -------------------------- | ---------------------------------- | ---------------------------------------------------------------- |
| world   | `claude/cube-beings-world` | `session_016Z4TKnxLhxiAWGpEr3D5Yy` | skeleton read at `22dc9d5e5`, unmerged until matches are counted |
| brain   | `claude/cube-beings-brain` | `session_016Z4TKmeT9R8NVbAvJTvmSb` | pure modules pushed, waits for `world`'s skeleton                |
| looks   | `claude/cube-beings-looks` | `session_016Z4TKp4TaHfmEx2j7GYVZK` | in flight                                                        |
| hands   | `claude/cube-beings-hands` | `session_016Z4TKpXjewX9qrDK8Msyak` | in flight                                                        |
| sound   | `claude/cube-beings-sound` | `session_016Z4TKqBvaEqH62j69xb8qc` | merged at `9efc43adf`; the single match's cues to come           |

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
  - a being's `id` is stable and made from its home room: its voice is rolled
    from it;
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
