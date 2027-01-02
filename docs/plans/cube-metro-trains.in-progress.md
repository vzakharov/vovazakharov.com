# Trains for floor 20's metro

Floor 20 has lines, tracks, stations and maps, and nothing running on them. This
puts one train each way on every line. You can catch it, ride it, run from it,
and be run over by it. Taken whole, in one session and one PR.

Paths: `W/` is `src/cube/entities/world/`, `PC/` is `src/cube/pages/cube/`, `B/`
is `src/cube-backend/`.

## What a player gets

- **One train each way on every line**, its place told by the line and the
  shared clock alone. A ride takes as long as its track is long and its train is
  fast: 40 km/h for an old one, 45 for a shop window, 60 for steel, 70 for an
  office, gathered at about 1 m/s² and lost the same, 20 s of open doors. The
  modern ones brake for a tight bend; the old one takes it at its full 40.
- **At a last station** the train takes one of the two platforms, rolled for
  each arrival, over a scissors crossing just before it. The driver walks to the
  other end and it leaves. Where two lines end at one platform of a Central, the
  train that comes second takes the free track.
- **Four kinds, rolled per line**: old, steel, shop window, and the rarer
  office; colours, lamps, front, number of carriages and wear are rolled too.
  The more other lines call at a line's stations, the likelier it has a modern
  one, by odds and never by rule. A mannequin drives. A sign on the front says
  where it ends.
- **A line takes after its train**, told from its tunnel before any train comes:
  dark brick, wooden sleepers and a few failing bulbs for the old, bare concrete
  and tubes for steel, pale panels and an even strip of light for the office.
  Its stations lean the same way.
- **Riding**: doors open on the platform's side and boarding is plain walking.
  Aboard, you walk about the carriage. It shakes at every rail joint, the old
  ones most and the office least, and each more or less by its wear. In a bend
  your head leans out by how hard the bend pushes; in the worst you lose your
  footing, as on the sleepers. Leave while riding and you are back in the same
  seat, wherever the train has got to.
- **Sound**: the rails sing first, then wind, horn, roar, brakes. Inside, wheels
  knock over the joints and squeal in tight bends, and each kind has a voice:
  creaks, rattling glass, a motor's whine, a hum with tapping blinds.
- **Heard from far off**, by who has never seen a track too: a low rumble comes
  through walls and floors into ordinary rooms 200–300 m away, from the side the
  train is on, and farther along the tunnel. It is the clue that there is a
  railway, and which way.
- **Close by it shakes the view**, of whoever is on the platform or beside the
  track: by its kind, its wear and its speed, gone a few rooms off, and gently
  on a device that asks for less motion.
- **Motion blur**, for trains alone: the train smears past a sharp platform, the
  tunnel smears past a sharp carriage.
- **On the track it kills.** The page sees the hit and says so; the death and
  the waking up are the ones there are.
- **A revenant it hits** is thrown some 30 m the way the train goes, lies, gets
  up and hunts on. A burning one is out at once. They neither look out for
  trains nor seek them.
- **Maps give real ride minutes.**

Not in this run: fare, controller, the toy train, a next-train clock.

## What has been measured

- Cold, as the site builds it, laying a whole line takes 0.15–0.25 s for most
  and 1 s for a circle; nearly all of it is the lens, 2.25 ms for each 16×16
  cell met. Laid once and kept, it costs nothing. So lines are laid off the
  frame, and on the server a few stretches a tick.
- Unbent length will not do in its place: a stretch is really 0.44–2.3 times as
  long, which at a fixed time would be a train doing 20 to 115 km/h.
- Taken at 50 km/h whatever the train, a median bend pushes as a 2° tilt does,
  one in twenty as 10°, one in a hundred as 21°.
- Of 18,000 lines, a town's own meets 2 others at its stations, one that runs
  from town to town 9, a circle 23 (medians). That number sets the odds of a
  modern train.
- Track middle to platform edge is 1.55 m, so a carriage 2.7 m wide clears by 20
  cm on the straight. A rigid 10 m carriage needs a bend of 83 m or more beside
  a platform; part 2 measures what platforms have, and narrows or shortens the
  carriage if they have less.

## Parts, in order

Each ends in a commit that stands on its own, with its tests.

### 1. The timetable

- `W/line/network`: `wholeLine(towns, leg)` gives a whole line, the same from
  whichever leg it is asked. Its number, and the path of its dice, is its
  smallest stretch's.
- `W/line/run` (new sub-slice): a line's tracks joined end to end, each point's
  distance along it in a typed array, the distances trains stop at, and how fast
  a train goes at each point: as fast as its kind may, held in bends, gathered
  and lost evenly.
- `W/line/timetable` (new sub-slice): stays, turning at the ends, half a period
  between an open line's two trains, a circle's two going opposite ways, phase
  rolled by number. `trainsAt(trains, epochMs)` gives each train's distance,
  speed, heading, track and doors.
- The clash at a Central: an arrival looks only at the other line's stay that
  began before it and overlaps it. No chain can form, since a line's own two
  arrivals are minutes apart and a stay is under one.
- Only sums, products, quotients and roots, as the tracks themselves.

### 2. The train

- `W/train` (new sub-slice): the dice, the kinds' odds by how many lines a line
  meets, their speeds and how hard a bend may push in them, a carriage's plan
  (sides, doors, seats, poles), and `carriagesAt`, each carriage a chord between
  its two bogies on the track, crossing between tracks eased over the points.
- `struckBy(carriages, from, to, body)`: what a train runs through between two
  moments, swept, so no frame can skip over a body.
- Measured here: bends beside platforms, steps of service doors near the track,
  and room for the crossing before every last platform.

### 3. Laid where it is needed

- The page's maze worker answers one more question, a line's run by its name,
  kept by name. Entering floor 20 asks for the lines in reach.
- The server lays a few stretches a tick until it has the line, and until then
  works out no hit.
- One clock: nothing today corrects a computer's clock, and 100 ms is 1.4 m of
  train. The socket's first word carries the server's time and the page counts
  from that.

### 4. Drawing

- `PC/painter/trains`, a pipeline of its own shaped as `ink`'s and `glasses`'. A
  kind is packed once, in the carriage's own frame, into a buffer that stays;
  each frame writes a matrix per carriage. The stage's way for bodies would
  repack and send some 8 MB a frame.
- Opaque parts through `stuff`, with the room's light read per fragment;
  interior lamps worked out in the shader; windows blended, after the walkers;
  headlamps as `beams` in the frame's uniforms, in the metro alone, since
  nothing stops them at a wall.
- A carriage is drawn when any room under it is in the mesh.
- Rails of the scissors crossing in `W/trackside`, with a gap in the live rail.
- The same hook serves the cameras; portals get theirs.
- The four kinds from the concept's measures, with more colours than it had, so
  that lines side by side seldom match.

### 5. Riding

- `walk.ts` is at 396 lines and the server's `world.ts` at 397: both are split
  first.
- A standing train overrides `footingOf`: its sides are rails, and at an open
  door the edge and the pit are gone. So boarding needs nothing new of the body.
- `W/aboard` (new sub-slice): a carriage as a body finds it, the seat somebody
  has in it, its sway, and the stretch of line drawn at once for who rides.
  `PC/trains/aboard` walks a body on and off: each frame it goes along with its
  carriage first, then walks among the walls of that.
- `aboard` joins `locationSchema`, optional, so the movement, the last place and
  the server's copy carry it together. Others place a rider by their own clock.
  Back where the line has no such carriage any more, you stand where you were.
- Shake, lean and stumble as above, through `slip.ts`'s tipping of the head;
  calmed where the device asks for reduced motion.
- At 2.8 rooms a second the picture would be rebuilt every 0.36 s. One picture
  serves six rooms of line instead, a stride, seen from every second room of it
  and four past its end; the next is made meanwhile, 4 ms at a time. A stride
  takes 1.6–1.8 s to ride through and some 70 ms to make, and has 230 rooms in
  sight, 335 at the most.

### 6. Death on the track

- The page sweeps its own body each frame with `struckBy`, the interval capped
  after a hidden tab, and sends `{do: 'hit', at}`. The server asks the same
  function whether a train was there then, and runs the death there is.
- Signed out, the page holds the death itself, as it holds the rest.
- A scene of its own in `dying.ts`: headlamps, horn, dark.
- With no page open nothing hits you.

### 7. Revenants

- `B/features/beings/hunt`: every newly laid course is cut where a train would
  meet it, followed by being thrown along the track's own points, lying and
  getting up, clear of the rails. One new state, `felled`; then the hunt goes
  on, or the way home.
- A rider counts as out of reach, worked out by the server from the clock: the
  hunter loses them and wanders, as when they are ashore.
- The state's schema goes live with the trains, and a page left open from before
  would not know it: the page learns to pass over a state it does not know.
- Simulated on floor 20 for the slowest look before and after.

### 8. Sound

- `features/sound/trains`, on the follower the burning and the showers have: the
  nearest two trains, each with its roar, rails and brakes; horn, doors, squeal
  as shots begun from the timetable, so that everybody hears one train. Distance
  is measured along the tunnel, a straight line there crossing walls.
- The rumble alone is heard through walls, by the straight line to the train and
  some 50 rooms off, so it needs the trains of the lines that far about a room
  that has no track itself.
- What shakes the view of who stands by it is that rumble's own course, so that
  one sees what one hears.
- Inside, a source at the ear, as the telephone's. The knocks heard are the
  knocks that shake.
- Listened to on the sound bench: a pass, a stop, a ride, each kind.

### 9. Motion blur

- A pass over the finished picture: each pixel's own speed from its distance and
  what it belongs to, train or world, smeared over a shutter of 1/50 s and
  capped. It runs only while a train moves in the picture or under the player.

### 10. Lines that take after their trains

- Pictures first, from the game's own tunnels: an old line, a steel one, an
  office one, and several of the shop window, with a station of each. None of it
  is built in before Vova has seen them.
- A line's kind reaches the tunnel's material and bulbs as the station's word
  does now: walls, lamps, sleepers, damp, and the rails' joints, whose knock is
  the one the sound and the shake have. Nothing moves on the map.

### 11. Maps, and the rest

- `W/chart` takes minutes from the ride between two stations, which needs the
  track between them alone, in place of a minute a border.
- `/cube/metro` and the board's metro zone say what runs.
- A `rehearse:train` with real keys and a local Worker: board, ride a stop, get
  off; be run over, wake up; see a revenant thrown.

## DRY notes

- **One function for where a train is**, `trainsAt` with `carriagesAt`, read by
  the page's picture, riding, death and sound, by the server's checks and by the
  cameras. Nothing else knows a train's place.
- **Reused as they are**: `coursesFrom`'s walking of a line, `trackBy`, the
  eased crossing of `lib/ease`, `footingOf` for boarding, `walk` and `slip` for
  the body, the follower and `telephone`'s ear source, `#kill` and `risenFrom`,
  `brokenOff` and `chosen` for a cut course, `toldOf(…, null)` for a rider out
  of reach.
- **Duplicated on purpose**: the trains' pipeline does not go through the
  stage's way for bodies. Bodies change shape every frame; a carriage never
  does. One path for both would either resend carriages or keep bodies.
- **Not extracted**: the concept's Blender scripts and the game's carriages
  share measures, not code. They are different languages for different uses, and
  the scripts are not in the repository.
- **Shared with a later toy train**: `W/train` takes its kinds as data, so a
  floor 21 would add a kind, a scale and its own line. Nothing is built for it
  now.

## Settled unless Vova says otherwise

1. Trains run on the right.
2. The clock is corrected for the whole game, not for trains alone.
3. A revenant whose prey has boarded loses them and wanders. It does not wait at
   the next stop.
