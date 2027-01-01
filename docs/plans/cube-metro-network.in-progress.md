# A metro on floor 20

Floor 20 gets a railway: two-track tunnels along a quarter of its 64-room region
borders, stations where lines meet, and the rooms a tunnel cuts off turned into
backrooms. What was measured, drawn and decided is in
`docs/remove-before-merging/cube-metro-network/findings.md`; the pictures are on
the cube board, zone "A metro for floor 20".

An elephant (`.claude/skills/plan/elephant.md`): one branch, one PR, a pause
after each bite.

## What holds throughout

- **Any place is told from that place alone.** A room is asked about and answers
  from its own town of 16 × 16 regions, never from the whole floor. No train,
  name or line may need more.
- **Nobody is walled in.** Whatever a tunnel cuts through stays reachable, and
  that is held by a test on real regions.
- **Every player gets the same floor**, so only sums, products, quotients and
  square roots may enter, as in `floor/model/lens.ts`. The sketch's sines and
  exponentials go.
- **No trains, no new word for "sin", floor 21 untouched, hatches left where
  they fall** (Vova).

## Eaten so far

**The lines, in the maze.** Floor 20 has its network: wide winding tunnels one
can walk along, opening into stations, with a door where a border had an
opening. All of it still looks like the Platform floor, and it can be played
from end to end.

- **Which borders carry a line** (`line/model/lines.ts`) comes from the town's
  own number and its four gates: two lines through, more of its own until no
  corner is over one border from a line. They touch and turn away from each
  other, never cross.
- **Where the track runs** (`line/model/tracks.ts`): the border, unbent exactly
  and eased, more at a turn. A border's track is the points it goes through,
  each marked as in a tunnel or at a platform; the rails, the platforms' edges
  and the schema can be read off them.
- **What it takes** (`metro/model/rooms.ts`): every room the tunnel, a platform
  or a hall touches, told apart by `groundOf`. All of them stand open to one
  another.
- **What it leaves** (`metro/model/doors.ts`), one 64-room region at a time. The
  largest piece a tunnel leaves of a region is the region still, with a door
  onto the tunnel at every opening it had there and a door into each station at
  its corner. Crumbs of one or two rooms are niches of the tunnel. Larger ones
  have a door onto it, and are the backrooms to come.
- **Slanted walls, restrooms, rooms for sale and portals leave the tunnel
  alone.** A walk worked out by the server or a hint finds the way round.
- **A wide hall is seen a bay at a time** (`sight/model/bays.ts`), by the worker
  that furnishes the rooms ahead, which hands the page both. Up to some 300
  rooms are in sight at once, against 50 in the maze, so whatever a tunnel's
  rooms hold is paid for six times over.

## Rest of the elephant

- **The track itself.** The bed 1 m down all along, rails and sleepers, a dark
  tunnel, stairs at every door onto it, platform edges one can step off. Falling
  is a choice; climbing back is by the stairs.
- **Stations.** A name of six letters of Dahnencode and a second word, and a
  look of each one's own: colours, tiles, columns, lamps. The schema on the
  wall, the straight version, in minutes on foot.
- **Backrooms.** The cut-off rooms get floor 2's look and furniture.
- **What was there before.** Rooms bought, things left and creatures living
  where a tunnel now runs. Wanted: one technique that serves the next change as
  well, and that the game explains in its own words, since "things will change"
  is one of its pillars. The public ledger held one entry for floor 20 on 1
  January, a sheet since carried off; where players last stood is the server's
  alone. Read it again before the merge. Changes before this one moved bought
  rooms by a list made by hand (`0010_moved-rooms.sql`), or let them change
  where they stood (slanted walls), and told the player nothing.
- **Revenants in the tunnels** (not in this run, Vova). One works its walk out
  from blocks and gates, so along a tunnel even a walker would outpace it: it
  has to know the lines as roads. A portal it comes out of ten rooms off is in
  plain sight there. With trains, one can be led in front of one.
