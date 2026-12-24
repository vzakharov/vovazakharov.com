# The cube's beings: a mannequin set alight

The lead's memory for a `/carte-blanche` run. Lead session
`session_016Z4TKmf9KSe3Ceu91VpVF5`, branch `claude/cube-beings-9eppm0`, every
agent on Opus, readers on Sonnet. No merge to `main`: a preview slot is enough.

## The operator's words

The brief, the questions asked and answered, and every steer since are verbatim
in `docs/remove-before-merging/cube-beings-9eppm0/`: `operator-words.md`, then
`-2` and `-3`. A new one is quoted in the last, in a commit of its own, before
anything changes for it.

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
- **What is carried is a list of matchboxes**, each the room it was found in and
  how many matches it holds. The room is its name and its paint, and a rarity to
  come can be read off it with nothing stored.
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
- **No being goes through a hole, and none goes above floor 6** (his word).
  Floors 1 to 5 have no portals (`PORTALS.first` is 6), so one whose quarry is
  up there, or on the island, wanders its floor until they are on one portals
  reach. A mannequin of those floors cannot be set alight: it would have no way
  to water. Making the floors a price's height away was beaten, since a fire
  that never ends is not one.
- **Showers are read from the future**: the schedule is deterministic, so the
  brain picks one that will be running when it arrives.
- **It hunts only who lit it.** An online player's place is their last move; an
  offline one's is kept in SQL. Nobody away is lunged at, so a death waits only
  for whoever left in the middle of one: kept with its pose, it is sent before
  anything else at their next hello.
- **One death does not clear the others' debts.** The avenger that had its
  quarry walks home; every other fire of theirs wanders its floor until they are
  on it, or on any floor portals lead to, which the operator called their reach.
- **A balance is never always on screen**: he said that "devaluates the game".
  The inventory opens on `I`, or a button on a touch screen.
- **Firing has a key of its own, Space** (his word): it strikes a match, and by
  a mannequin, under a price tag with the fine, sets it alight with the one
  burning. `E` is left to doors, phones and taking, so a door opens with a match
  lit. A strike anywhere spends the match, which burns ten seconds and lights a
  dark room a little for whoever holds it. A burning one is thrown away once it
  has lit something, at the end of its ten seconds, or with its box's number
  key, which puts an unlit one away.

Layers: matchbox seeding goes in `features/decor` (it needs the furniture's
place, and features cannot import each other), read by page and server alike.
Mannequin looks stay in `features/happenings` beside `figureAt`. The brain is
`cube-backend/features/beings`. The object's class composes them in
`cube-backend/app`.

## What reading turned up

- No workflow is scheduled today. A `schedule:` on `deploy.yml` would publish
  all six sites, since its gate defaults to `all`.
- The preview Worker is shared by both preview slots.
- Capture scripts run their own `next dev` on a free port, whose origin the
  Worker refuses; a page-against-Worker test needs port 3000 and `wrangler dev`.

## If another builder is started

The rules every one of them was given, and the seams that stood for all, are in
this file at `bf19ab763`, § "Rules for every builder" and the section after it.

## Packages

The first wave — world, brain, looks, hands, sound, death, ledger, rehearsal —
is merged; what each was asked for is in this file at `b21bc6608`.

- **standing still** (the lead, built) — on his word of the 23rd, his notes 1
  and 2:
  - one waiting for a portal runs about the rooms around it, neither to its door
    nor away from it, and goes to it only for its minute, an avenger too;
  - an avenger does not lunge at a quarry that stands still. It comes to just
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
  - an empty box stays, to be filled. A matchbox costs six matches by itself and
    each match in it one, on his word that the price should follow the rarity: a
    box lies in one room of 118 and a loose match in one of 18. Six for the
    whole of it was beaten: a full box would cost less than its matches;
  - the ledger's new shape comes with a migration of its rows, not a reset of
    the preview: a row in the old form stops the server's object from waking at
    all, `/reset` included, and he keeps his room, his balance and his avengers.
- **sins** — his word. Every fire one has lit and not yet died of is a sin to
  atone, wandering ones included; dying of one atones for it. The server counts
  them, the menu and the inventory say how many, and nothing says where they
  are: during a walk the scream and the footsteps stay the only warning. What
  adds a sin wears a price tag of its own, which names the sin beside the
  cubles.
- **refuge** (`brain`'s session) — his word on rooms of one's own:
  - while its owner is in it, an avenger of theirs comes to the doorway, stands
    outside and shows no face, however near they come. One that is inside when
    they buy the room, or run into it, walks out: a room bought in time is a way
    out of a chase. Somebody else's room shelters nobody, and their own is only
    a room to an avenger while they are elsewhere;
  - the room's border glows green underfoot, the map's green;
  - while a match of theirs burns, ten seconds from the strike, an avenger that
    sees them comes no nearer and does not lunge, though they walk, and backs
    off where they come at it. A lunge once begun is not stopped: the match is
    struck in time or not at all. Thrown away, it still counts its ten seconds,
    since the server hears of the strike alone.
- **your rooms** — the menu lists the rooms one owns, each a live picture drawn
  by the game's own renderer of the view out of the room, the way that shows the
  most rooms on, with what the player's own map has around it in the corner, and
  a press goes there. It costs half the teleportation tax. A day's gift buys
  ten, an avenger needs minutes to come after, so a trip is worth it and not
  free of thought. The server charges it, and refuses while an avenger stands
  by, unless one sets out from a room of one's own: going is a step, and a step
  is what it waits for. A tenth of the room's price was beaten by the operator:
  the top floors' prices are not for travelling there.
- **pack** — avengers, alight or put out, do not horde. A portal one has picked
  is nobody else's until it is gone through; two after the same player come by
  different ways and stand by on different sides; from a match they back off in
  different directions. And no holes, nor floors above 6.
- **keys** — firing on Space; `V` to look at the box in the hands, which is also
  what a press on an empty box in the inventory does, the box from before coming
  back after; only boxes with matches have numbers, the empty ones listed last,
  and each shows its count; the next box comes up by itself when one empties;
  one walks on while a find is looked at, and a number key cuts the look short.
- **welcome** — a first matchbox for everyone, on the first surface past floor
  1, with the cube's mark, a welcome from its friends at Cubeworks and one
  match, free of charge. It is each player's own: whether they took it is a
  property of theirs, no entry of the ledger.
- **tax** — whoever arrives where walking, a hole or a portal could not have
  brought them (an address typed, bookmarked or gone back to, a cheat, a trip
  out of the menu) pays 20 cubles, on every floor, and half for a room of their
  own: one tax in place of a tax and a fare, his idea. One who cannot afford it
  pays nothing and arrives all the same: it is a tax and no lock. The server
  judges, by where it last knew them to be; its own carrying, a rising after
  death and a return to where one left off are free of it.
- **resurrection tax** — 50 cubles on every floor, taken as one rises and not as
  one dies: a public balance gone down would tell on a player whose death waits.
  With a match and a sin on the deep floors it makes 100, a day's gift. Whoever
  is short of it rises for nothing.
- **gifts** — 400 on the first day ever, 100 on a later one, and none that would
  leave more than 400: enough for a room and a few sins, and short of a room on
  floor 9 (479) without paying real money, his reasons. The first is told by the
  player having no entry in the ledger yet.
- **maps** — rooms bought are outlined, neighbours of one owner in one border
  whatever wall is between them, the player's in green; the whole floor has a
  scale in walking time, since lengths there are of two kinds, the cube's and
  the player's own.
- **finder** — a button that searches in the browser, in a worker and for a
  limited time, in place of a timetable worked out beforehand.

His words of 24 December, built by the lead:

- **No two burn alike**: what is charred, and how far, is rolled from the
  being's id, which every player has, so it is the same for all. What was rolled
  is remembered by `memo` in the `dice` app, whose rolls it saves.
- **Not the same portal twice running.** The door a being came out of is the
  nearest it has, and leads elsewhere a minute later, so half of all trips went
  back through it (389 of 791). One that burns or is on its way home goes by
  another first; one that hunts may turn back, or its quarry would shake it off
  by doing so. Never the same door again at all was built first and beaten by
  his word, "just not in a row". Water comes sooner for it: 7.0 minutes at the
  median in place of 8.2, 35 at the worst in place of 53.
- **The page loads what it will need as it opens**: the portals' worker is one
  for the whole page and the rooms' pictures come with it. A preview rebuilt
  under an open page takes the old files off the server, so whatever was asked
  for later failed the page. Keeping old files there was beaten: the slot is
  force-pushed whole.
- **Nothing is shown until everything is there.** The first movement that
  watches rooms carries a number, the server answers it once it has told of
  everybody in them, and the dark lifts with the next whole frame, or after
  three seconds. A fixed wait was beaten: too long for most and too short for
  some.
- **One's rooms are a list of stills with one live picture beside it**, as games
  list what they have saved. Twelve live pictures took turns at one frame each,
  so each had five a second; the one picked out now has nearly all of them.
- **Rooms that adjoin count as one**, on the map's own rule, sharing a side
  whatever wall is between: one entry in the list, one room to come back to
  after a death, one camera. That room is the one the suite is left by, a
  function of the rooms alone, so every page finds the same. The first room
  bought was beaten: it may end up walled in by the later ones.
- **On trial: a room is shown by a camera that hangs in the room before it**, in
  the far corner by the ceiling, and hangs there in the world too, turning by
  the shared clock for whoever stands under it. `?no_cctv` shows the view out of
  the room and takes the cameras down. A picture alone, with nothing in the
  world where it is taken from, was beaten on his word.
- **The game's copy says the usual thing plainly**: "Loading", not a funny way
  to say so. Its humour is in what is true of the world, "Some doors are more
  equal than the others" being his measure.
- **The box looked at stays shut** and is turned about in a loose figure of
  eight; the count of matches is at the bottom left.

## Team

> don't start _too_ many subsessions, ideally 5 is the ceiling, otherwise we'll
> run out of 5-hour quota too fast

> no, subagents are fine (esp. if they are simple enough to be run on Sonnet), I
> meant 5 top-level ones

So five sessions at once, and a builder may start subagents.

| Package                 | Branch                          | Session                            | State                                   |
| ----------------------- | ------------------------------- | ---------------------------------- | --------------------------------------- |
| world, ledger           | `claude/cube-beings-world`      | `session_016Z4TKnxLhxiAWGpEr3D5Yy` | merged at `c0d844900`; archived         |
| brain, rehearsal        | `claude/cube-beings-brain`      | `session_016Z4TKmeT9R8NVbAvJTvmSb` | merged at `5168d6e2b`; session archived |
| looks, death            | `claude/cube-beings-looks`      | `session_016Z4TKp4TaHfmEx2j7GYVZK` | death merged at `ffe33a9c2`; archived   |
| hands                   | `claude/cube-beings-hands`      | `session_016Z4TKpXjewX9qrDK8Msyak` | merged at `80d714178`; archived         |
| sound                   | `claude/cube-beings-sound`      | `session_016Z4TKqBvaEqH62j69xb8qc` | merged at `b6c5b012e`; session archived |
| matchboxes              | `claude/cube-beings-boxes`      | `session_016Z4TKpXDAjw8q9uwokudzo` | merged at `6ea4fdbdf`; session archived |
| bought rooms on the map | `claude/cube-beings-bought-map` | a subagent of the lead's           | merged at `197dae0c5`                   |
| cubles being spent      | `claude/cube-beings-spent`      | a subagent of the lead's           | merged at `01580afe8`                   |
| refuge, the lit match   | `claude/cube-beings-brain`      | brain's                            | merged at `bf8849f9b`                   |
| your rooms              | `claude/cube-beings-rooms`      | `session_016Z4TKp6iWNkAS7mPG2T87q` | merged at `487e2a5d9`; session archived |
| sins                    | the lead's own                  | the lead                           | merged at `a1685670e`                   |
| pack                    | `claude/cube-beings-pack`       | `session_016Z4TKnajghxTVqAZVssUTM` | merged at `4d2585f2d`; session archived |
| finder                  | `claude/cube-beings-finder`     | its own                            | merged; session archived                |
| keys, viewing           | `claude/cube-beings-keys`       | `session_016Z4TKmx4oea7S7F6W53xFH` | merged at `4d2585f2d`; session archived |
| welcome, then tax       | `claude/cube-beings-welcome`    | `session_016Z4TKobWrES7QebEg51sLz` | merged at `20f4bed58`; session archived |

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
  - the map shows players and no beings: an avenger on it would be a warning,
    and the scream and the footsteps are the warning;
  - one room in 16 holds a find, on every floor: at one in 60 Vova walked past
    most without seeing them. Most are single matches; a matchbox lies in about
    one room in 116, always on a thing and never on the floor, so it follows the
    furniture: the attic is rich in them and a bathroom has none;
  - the map learns of an opened door from the player's own alone. A door an
    avenger throws open is seen through and no more: it went down as the
    player's once, a doorway with no room beside it;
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
  the run is over before it is looked at. Whether the game should have showers
  rarer is his to say.
- His notes after a second evening's play are all in: a match thrown away once
  it has lit something, seconds of flailing on the spot, a lunge one may still
  walk in, the attack as one motion, the walk home after a kill.
- **Rooms are called by their numbers** (his last word, 24 December), with
  `NEXT_PUBLIC_CUBE_ROOMS=words` for the words phones spell their names with.
  The preview bakes no ledger into its build, so its world is its server's
  alone.
- **The rehearsal**: `pnpm rehearse:cube` plays the match, the fire, the run
  through portals, the shower, the hunt and the kill in a browser against a
  local Worker, awake and with the tab shut; its frames are in
  `docs/remove-before-merging/frames/rehearsal/`. A follower three seconds late
  at every door keeps up with a burning one in 72 runs of 75.
- Since `aa64c2c28`: whoever leaves with an avenger after them comes back to the
  very spot, whatever floor they cheated to; the other fires wander after a
  kill; a death that brings one to a room of theirs says so. The operator had
  taken his own room for a random place. A death that waited shows the killer
  once, though it has gone home to that very room since.
- Since `2f29ae926`: sins counted, the charred tag, the green border, the refuge
  and the lit match. **An avenger had hardly ever reached a player who was
  online**: the portal it comes out of near them must be one nobody sees, and it
  was asked whether anybody hears it, which reaches 14 rooms. From water to
  standing by on floor 10 took a median of 137 minutes with the page open, 14
  with it closed; now the two are alike.
- Since `487e2a5d9`: the player's rooms in the menu, each a live picture on one
  WebGPU device of its own, the walk undrawn behind them; a trip costs half the
  teleportation tax and is refused only where a step would kill. A mannequin may
  stand within a tenth of a side of the middle, where one arrives. The menu
  loads the walk's renderer with it (`cube-start.tsx` imports `CubeCanvas`
  outright); a lazy import would lighten it.
- Since `01580afe8`: what one pays drops off the balance where the price was
  read; a gain shows nothing, the gift's own line naming it.
- Since `6ea4fdbdf`: matchboxes of one's own, one to a number key. The preview's
  36 rows went through the migration whole, tried first on a local Worker woken
  on a copy of them.
- Since `5168d6e2b`: the refuge and the lit match played through in a browser
  (`frames/refuge/`, `pnpm rehearse:refuge`), and "avenger" in all the code. One
  that fears a match backs off from somebody standing still too, or it could bar
  their doorway, and fears it a second longer than it burns: a stalling page's
  flame outlasts the world's. 1,200 hunts without a picture all ended in a kill,
  none in the player's own room or by a burning match; medians in minutes from
  light to water, then to standing by: floor 6 1.8 and 3, floor 10 4.4 and 14.4,
  floor 20 4.1 and 5.6, floor 30 10.8 and 11.7, the same with the page closed.
  The slowest hunt took an hour.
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
  build: `cube-beings-1` (`a34b5d52c`, the fire), `cube-beings-2` (`61d2226be`,
  the dying scene) and `cube-beings-3` (`5168d6e2b`, the avenger that waits,
  with a film of its attack).
- Where to try it: https://claude.ai/artifact/NnLRQiSr3DTssvyaDsCDF2 searches in
  the browser, with the server's own brain, for a room with a match, a mannequin
  and a portal about to lead to 13 (`pnpm artifact:finder`). The brain is
  bundled as it is built, so a change to how a being runs, to finds or to
  portals calls for building it again.
- The PR: https://github.com/vzakharov/vovazakharov.com/pull/319, a draft. No
  child session runs. Left: the vet on the last head and `/finalize`, the merge
  being his word.
- Flaws known and left: with one's nose to a wall the box in the hands sinks
  into it; ten avengers at once brush past each other; arriving by a trip faces
  a wall. Never seen working: a real GPU's pace, and the sounds by ear.
- `check:masd` calls for a promotion only where a sliced layer could take the
  sub-slice, on his word that the rule was to be rethought; `happenings/staging`
  has siblings above and below it.
- The muthur sync offer (one commit behind) has not been made yet.
