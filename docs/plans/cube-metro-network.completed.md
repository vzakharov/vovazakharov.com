# A metro on floor 20

Floor 20 gets a railway: two-track tunnels along a quarter of its 64-room region
borders, stations where lines meet, and the rooms a tunnel cuts off turned into
backrooms. What was measured, drawn and decided is in
`docs/remove-before-merging/cube-metro-network/findings.md`; the pictures are on
the cube board, zone "A metro for floor 20".

Built, all of this run's part of it, on one branch and one PR. Vova was away for
most of it, so what would have been asked is settled here and listed under
"Settled without Vova".

## What holds throughout

- **Any place is told from that place alone.** A room is asked about and answers
  from its own town of 16 × 16 regions, never from the whole floor. No train,
  name or line may need more.
- **Nobody is walled in.** Whatever a tunnel cuts through stays reachable, and
  that is held by a test on real regions.
- **Any world would do.** Nothing is listed for the world there is, no clash of
  names either: another seed gives another metro with the same promises held.
- **Every player gets the same floor**, so only sums, products, quotients and
  square roots may enter, as in `floor/model/lens.ts`. The sketch's sines and
  exponentials go.
- **No trains, no new word for "sin", floor 21 untouched, hatches left where
  they fall** (Vova).

## What is built

**The lines, in the maze.** Floor 20 has its network: wide winding tunnels one
can walk along, opening into stations, with a door where a border had an
opening. All of it still looks like the Platform floor, and it can be played
from end to end.

- **Which borders carry a line** (`line/network`) comes from the town's own
  number and its four gates: two lines through, more of its own until no corner
  is over one border from a line. They touch and turn away from each other,
  never cross.
- **Where the track runs** (`line/track`): the border, unbent exactly and eased,
  more at a turn. A border's track is the points it goes through, each marked as
  in a tunnel or at a platform; the rails, the platforms' edges and the schema
  can be read off them.
- **What it takes** (`metro/model/rooms.ts`): every room the tunnel, a platform
  or a hall touches, told apart by `groundOf`. All of them stand open to one
  another. A tunnel keeps close to its tracks, and where it bends a slanted wall
  cuts each corner they leave room for; `NEXT_PUBLIC_CUBE_TUNNEL_SLANTS=off`
  builds the page and the Worker without those.
- **What it leaves** (`metro/model/doors.ts`), one 64-room region at a time. The
  largest piece a tunnel leaves of a region is the region still, with a door
  onto the tunnel at every opening it had there and a door into each station at
  its corner. Crumbs of one or two rooms are niches of the tunnel. Larger ones
  have a door onto it, and those nothing else leads to are the backrooms. What
  lies behind a door off the tunnel is a service passage up to where the maze
  first branches, and there a door stands, staff only by its plaque on the
  maze's side.
- **Slanted walls, restrooms, rooms for sale and portals leave the tunnel
  alone.** A walk worked out by the server or a hint (`route`) is the shortest
  there is where that takes up to 128 rooms, tunnels included; a longer one is
  the maze's own, led round what the metro took.
- **What is seen of a wide hall is reckoned a row at a time** (`world/sight`),
  by the worker that furnishes the rooms ahead, in some 2 ms and 10 at worst. Up
  to some 300 rooms are in sight at once, against 50 in the maze, so whatever a
  tunnel's rooms hold is paid for six times over.
- **The page never reckons rooms itself** (`pages/cube/unlaid`): where a walker
  outruns the worker, a sheet hangs across the way, "Loading your experience,
  pardon the inconvenience", signed by Cubeworks, until the rooms past it are
  there.

**The track itself.** The bed is a metre down all along; a body walks on it,
steps off a platform onto it, and comes back up by the steps or by climbing.

- **What there is to stand on** (`world/footing`): each room of the metro cut
  exactly into floor and bed, the platforms' edges, the steps behind every door
  and at every platform's end, their rails. One place answers it for the
  drawing, the walk, the fall, the thrown match, the dead, the other players and
  the server's beings (`groundAt`).
- **What stands on it** (`world/trackside`): rails, sleepers, the live rail's
  cover, handrails, a stop where a line ends, and a caged bulb over every door
  and every so often between.
- **The dark**: a tunnel has no lamps of the floor's, only its bulbs, a quarter
  of them dead for good. Those far off fail before the rooms in sight end: from
  45 m they dip, past 65 only try to start, past 85 never do. Its walls are bare
  concrete and soot with cables along them, with no furniture, finds or
  mannequins; a column never stands on the bed or over its edge.
- **Its gravel crunches** under whoever walks on it, the player, another or a
  hunter (`underfootAt`), sleepers knock, puddles splash, and a platform sounds
  of its tiles. A player on the tracks now and then loses their footing, oftener
  running than walking, and the view tips with them.
- **A step off an edge is a fall**, faster and faster, with a landing; a hole
  over a track drops one all the way to the bed.

**The stations.** Each has a name, a look of its own, and a map of the lines
about it.

- **Its name** (`world/chart`): six letters of Dahnencode, of where it stands,
  and a second word that is true where it can be: Central at a town's hub, Gate
  at its gates. The number of its crossroads is what is lettered, a hub's or a
  gate's the number of its town. So no two stations of a floor share a name,
  whatever the world's seed, and a change to where lines run renames none that
  stays where it was; `names.test.ts` pins a few.
- **Its look** (`theme/station`): one number picks colours, a wall pattern, a
  dado, a frieze, a floor, a ceiling, lamps, their warmth and a column, out of
  414,720. The shader draws all of it from that number
  (`leisure/metro-station`).
- **Platform edges** (`footing/model/brink.ts`): a pale stone rim and a yellow
  strip behind it, cut round the steps and round each other at an interchange.
  Columns stand on the corners of rooms and a body goes round them.
- **The ways in from the maze** are arches as wide as the room, in the station's
  colours and a shape of its own, with its name over either face
  (`NEXT_PUBLIC_CUBE_STATION_ARCHES=off` builds doors instead). A platform's
  dead end is for sale as any other.
- **The boards** (`place/model/station-board.ts`, `pages/cube/stations`): on
  every whole wall, in turn the name, the map, the name, and where the lines go:
  on a platform the stations its line ends at either way, in a hall every line
  by its two ends, an arrow to each platform (`place/model/station-ways.ts`). A
  line that goes on from town to town ends at each Central, where its colour
  does. A map is that of the nearest platform (`nearestPlatform`): its line in
  full, every station of it named, and whatever other lines run about it, paler,
  only the stations where they meet named, and smaller (Vova: "just some of
  them"). At a Central, where the colour changes, that is the line either way.
  It is as large as the line needs (`chart/model/frame.ts`), from 7 squares by 5
  to some 25 by 25, its lettering smaller where the names crowd
  (`stations/lib/map-names.ts`). Between two stations of its line stand the
  minutes a train would take (Vova: "not by foot -- by to-be train"), one to a
  border with the stop in it, until there are trains. A map is stretched to fill
  its board, so no one length on it could stand for a time.
- **Circle lines** (`line/network/model/courses.ts`). Where the through lines of
  the four towns about one place all turn round it, as at about one such place
  in sixteen, they are one line with no end, told from those four towns alone.
  It has a colour of its own, yellow or light blue with dark edges, so that two
  that meet are told apart; its map is the whole of it, mostly 35 to 50
  stations; its signs name the next station either way (Vova's idea), and a
  hall's say "Circle Line".

**The backrooms.** The rooms one can only come to over the tracks are the
offices of floor 2: its carpet, its desks and finds, its sounds. Some one room
in 500 is one; half of their pieces have four rooms or more, and the largest met
has 93.

- **What is one** (`isBackroom`): a room of a piece the tunnel cut off, with no
  way out but doors onto the metro, its neighbours' over a region's border
  counted in.
- **How it is dressed** (`dressOf`): every room wears the theme of some floor,
  its own but for these. What furnishes, sounds and draws a room asks for its
  dress; its air, its lens, its prices and its lettering stay floor 20's. Any
  floor can have rooms dressed as another by this.

**What was there before.** A room somebody bought where the metro runs now is
gone, and the game says so where it stood: the sign still hangs, at the height
it had, and below whose room it was it says "until things changed". The same
will do for the next change, whatever it takes.

- **One place says which bought rooms are gone** (`isLost`). Such a room has its
  sign and no more: no camera over it, no walls in its owner's colours, no place
  in a suite, and nobody wakes up at home on the tracks. Nothing moves in the
  ledger, and nothing has to be moved by hand.
- **A drawing keeps its place in the ledger** when its restroom is gone, unseen,
  and a creature stays in its paper (`homesAmong`). Without that one such
  drawing stopped the game for everybody, every night.
- **Who it concerns**: nobody yet. On 1 January the public ledger had one entry
  for floor 20, a sheet since carried off. To be read again before the merge;
  where players last stood is the server's alone, and who left by a track is
  stood on its bed.

**Finding one's way from outside.** `/cube/metro` draws a station at random, or
one searched for by the lettered half of its name, seen through its cameras and
on a map without the floor's hand. `pnpm artifact:metro` makes the same page a
single file.

## Left for later runs

- **Trains**, their lights, honks and timetables, each told from one place alone
  as the lines are; the minutes on the maps told from how long the track itself
  is, with the stop, the pulling away and the braking counted (Vova: "a formula
  accounting for stop & acceleration/decceleration"); what "sin" is to be called
  on the tracks; floor 21's ceiling under a platform, and the toy train there.
  All of it is on the board.
- **Revenants in the tunnels** (not in this run, Vova). What is held now: of a
  hundred hunts about a station none went through a wall, and 97 ended within
  six minutes. What is left: in a backroom more than 200 rooms round from where
  it starts, one is not walked to, and a hunter was seen looking for a portal to
  it for half an hour in vain. A quarry more than 128 rooms off is sought
  through the maze rather than down the line, which has to be known as a road
  for that. A portal one comes out of ten rooms off is in plain sight in a
  tunnel. With trains, one can be led in front of one.

## Settled without Vova

Each can be turned over when Vova is back; none is written anywhere as a wish of
Vova's.

- The regions' borders are 64 rooms apart, not 128.
- A line may end in the open, at a red stop.
- Crumbs of one or two rooms are the tunnel's niches, or the station's they are
  by.
- Steps are 0.8 m wide. At the tightest walls they reach half a metre into where
  a train will pass.
- A mannequin keeps to the steps on its way up, where a player climbs.
- A far lamp depends on how far the eye is, so two players apart see one lamp
  differently; two at one place see it alike, and that is the rule.
- A hole whose room below is a tunnel lands on the bed. The one from 20 down to
  21 opens in the bed like in any floor, and is left with the plot hole.
- In a tunnel nothing is furnished, hung, hidden or staged; only knocks and
  footsteps are heard.
- Bulbs are some 25 m apart, a quarter of them dead.
- A station's name is lettered as every sign of its floor is: the floor has a
  hand of its own for over a third of the letters, and writes each in it, at
  every place it stands, by the same chance again, so about one in seven of all.
  Three plates with the name hang by turns, each worn in places of its own.
- A station's own word belongs to its spot; the word after it says Central,
  Gate, an End or the like where no line goes on, and anything else elsewhere. A
  new word joins a list at its end and renames only the stations that get it.
- A line's colour goes from one gate of a town to the hub and changes there, but
  on a circle line; no other line has a name.
- Two of a town's own lines that end at one station, where none goes on, are one
  line (Vova's yes), unless they meet elsewhere too: then one would come back to
  itself. Some 27 stations in 400 towns are such an end of two.
- No map shows a tunnel's service doors.
- The yellow strip is the same in every station, whatever else differs.
- The maze's own rooms of floor 20 look as they did, though every station by
  them has a look of its own.
- Only rooms reached over the tracks alone are backrooms: a cut-off piece with
  an opening left into the maze of the next region is maze.
- Backrooms are seen in floor 20's air and through its lens, though floor 2's in
  everything else, and a dead end among them is for sale like any other.
- Between the stations where lines meet there is another as soon as there is
  room for one, so they come rather evenly.
- The name hangs in every other room of a station, the map in one of four and
  the ways on in one of four.
- A map is always north up, whichever wall it hangs on. About one in twenty of
  the other lines' interchanges has no clear room for its name and goes without.
- The live rail's cover is for show: nothing happens to whoever touches it.
- Any four by four rooms of a floor may have a portal, which needs a wall. Where
  such a square is all tunnel or hall, one wall is left standing on its own, the
  farthest there is from any track, with steps to it in a tunnel.
- A change that moves any wall of floor 20 raises `METRO_LAYOUT` by hand, and
  `maze/model/metro.test.ts` fails until it does.
- The beings of the server walk straight off platforms and through handrails.
  They find their way on this floor slower than on others: 0.1 s at the median
  for the first look of a hunt, 2 s at worst.
- A room that is gone is not paid back for, and its owner can still go to it
  from the list of their rooms: what they find there is a tunnel and their sign.
- The sign's words: "Until things changed", and when it is read, "It was a room
  until things changed. They do that here."
- A drawing whose restroom is gone is told of nowhere but on the map. The change
  that first takes one should hang it in another restroom, found as a new
  creature's home is (`homeOf`), not by a list made by hand.
