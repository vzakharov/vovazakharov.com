# Floor 20, measured for a metro

Measured on 2027-01-01 on `main` at `e657e9e946`, in the planted world's own maze. Times are running; walking is 2.5 times longer.

## The floor

- It is the "Platform" floor (`METRO_PLATFORM`), whose own note calls it "a platform with no track beside it". The floors about it are Laundry (19) and "Nursery, night" (21).
- 524,288 × 524,288 rooms of 5 m: **2,621 km a side**. A train at 80 km/h crosses it in 33 hours, at 300 km/h in just under 9.
- Running is 0.7 rooms a second, 12.6 km/h, without limit; walking 0.28.
- One door in about 31 is a portal, one portal to 480 rooms: some 573 million on the floor. Shut, a portal is any door.
- Nobody stores a map. Every wall is worked out from its place alone, whatever the floor's width, so whatever a metro adds (where a station is, which line, when a train comes) has to be computable near one room without reading the rest.

## Its regions

The floor is cut into four, each part into four again, down to cells of 16 rooms; then the grid is bent, the widest bend moving a place by up to 4.5 km. Before the bending a region is a square of 2^k rooms a side:

| Rooms a side | Across    | Regions on the floor | Half the players are out in                             |
| ------------ | --------- | -------------------- | ------------------------------------------------------- |
| 64           | 320 m     | 67 million           | 13 min (a quarter within 5, a quarter over 37)          |
| **128**      | **640 m** | **16.8 million**     | **47 min** (a quarter within 20, a quarter over 2 h 20) |
| 256          | 1.28 km   | 4.2 million          | 2.7 h (a quarter within an hour, a quarter over 8 h)    |
| 2,048        | 10.24 km  | 65,536               | not measured                                            |

The bending spaces them unevenly. From the middle of one to the middle of the next, in a straight line, over the floor's middle 61 km, nine in ten lie between:

- 64 rooms: 180 and 549 m (95 m at the least, 1.0 km at the most);
- 128 rooms: 354 m and 1.1 km (201 m, 2.1 km);
- 256 rooms: 741 m and 2.1 km (421 m, 3.6 km).

Each doubling takes about 3.5 times as long to leave. Half an hour would be about 100 rooms, 500 m, which no region is.

The player timed here starts in a random room, keeps one heading and remembers every room; at a dead end they go back to the most promising opening left untried. In a region of 128 they hit about 225 dead ends and spend 40% of their steps on rooms already known. How hard they hold to the heading hardly matters (0.5, 0.7 and 0.85 came out alike). Real players would be quicker where they see a dead end from its doorway, by a fifth at most, and slower for forgetting and for stopping to think.

Other players, out of a region of 256 (251 starts):

- knows the way: 186 rooms, 4 min;
- wanders into the nearest new room: 16,700 rooms, 6.6 h;
- remembers nothing and only never turns back: 108,000 rooms, 43 h;
- keeps a hand on the wall: 1 in 11 gets out, the rest go round and round, most within 24 rooms, since doors and gaps turn the walls into islands.

The one who keeps a heading goes through about 280 doors on the way out of 256, so 94% of them would open a portal first.

## Why borders are what counts

**A region has 3 to 7 ways out, 4.7 on average, among some 770 border walls** (232 regions of 128 rooms; 64 gives the same). Three quarters of the ways lead to the three regions it shares a block with. The reason is in `src/cube/entities/world/maze/model/maze-arms.ts`: where a block's four quarters meet there are four borders, "arms", however long; three of them have one gate each, and each has one doorway. So the longer a border, the rarer its openings, and two sides of any region belong to longer borders than its own block's.

A line drawn anywhere else is no such obstacle: a square of 160 rooms takes 26 min to leave, less than the real region of 128.

## Railways along the borders

Vova's idea: the borders themselves become the railways, and the line is a smooth one, every room its smoothing touches ceasing to be a room of the maze. Whether all borders carry one or some is open.

How long a player who keeps a heading runs before they stand at a border with a railway, and before they are through one (127 starts, minutes, a quarter / half / three quarters there by; the count stops at 10 h). The maze is as it is today, no room taken out of it:

- every border, 64 rooms: at it 0 / 2 / 5, through it 5 / 13 / 38;
- half the borders, 64 rooms, each on its own roll: 2 / 6 / 18, 12 / 33 / 96;
- every border, 128 rooms: 1 / 5 / 13, 15 / 43 / 172;
- towns, 64 rooms: 7 / 60 / 307, 36 / 137 / 568;
- towns, 128 rooms: 45 / 311 / over 10 h, 278 / over 10 h / over 10 h.

"Towns" is the sketch in `lines.ts`: to each 16 × 16 regions two lines that go on into the next towns, one to three of its own and sometimes a ring, 83 borders of 512 in all. A town's lines are worked out from its own place, so no more than one town is ever read. `floor-20-railways.webp` has it beside every border, `floor-20-schema.webp` with the bending undone. `floor-20-border-blank.png` is one border with the real walls, rooms (264450, 261278) to 160 × 112 on, for Vova to draw on.

**Vova's sketch of the track** (drawn on the blank): it follows the bending function itself; its walls are room walls, and inside is a dark, very poorly lit tunnel; where a horizontal and a vertical meet the walls open and there is a station; where the border had an opening there is a service passage («служебный проход») across the track. One border carries one line at most.

- The bending is continuous but not smooth: a sum of straight-sided patches from 4 rooms wide up, so a border kinks by up to 60°. Eased along itself by a Gaussian of 8 rooms it is a railway: within 1.4 rooms of the border 95% of the time (3.5 at the most), 1% of it tighter than 100 m and 0.1% than 50 m, over 72 km of borders. That reads 32 rooms of border to either side, so a track is worked out from its place alone.
- **The picture Vova and I have come to** is `floor-20-tracks-touching.webp` with its close-up: the track on the border, and at a corner each of the two lines turning away, eased over 16 rooms there, with curved platforms and a hall between. Vova likes these interchanges. In the blank's window the halls are 56 and 82 m and the tightest bend 59 m; a tunnel for two tracks, 9 m wide, and the stations take 1,217 rooms of 17,920 and leave 266 more in pockets with no way out. Turning over 10 rooms instead: halls of 32 and 50 m, a bend of 42 m, 125 rooms in pockets.
- Both openings in view are under the track, and become service passages: two doors facing each other across the tunnel, about 4 s apart at a run and 10 at a walk, 2 s and 5 of it in a train’s way (`floor-20-service-passage.webp`). As drawn nobody gets over a line otherwise, short of going round its end or taking a portal: the hall joins only the two platforms on its own side of the tracks, and the two sides of one line are not joined.
- The other way, `floor-20-tracks-crossing.webp`: lines go straight on and cross on the level. 115 rooms in pockets, a bend of 83 m, no hall. Borders meet at 17° at the least, at under 30° in 1% of corners, at 68° in the middle (8,836 corners of 128 rooms).
- `floor-20-touching.webp` is a network of such lines that touch and never cross, 64-room borders, a quarter of them laid. A player is at its track in 4 / 20 / 70 min (101 starts).

- That network is one piece: over its 16 inner towns every line connects to every other. One line end in five is in the open (72 of 340).

**The pockets**, in the blank's window with the turns eased over 16 rooms: 99 of them, 75 of one or two rooms, 19 of three to nine, 5 of ten to twenty-five. All have a wall to the track's rooms and 93 one to the maze that is left, so nearly any can be opened either way. What the game already has bears on them: a dead end is for sale (`sale.ts`), a portal may stand in a pocket's wall and leads somewhere else every minute (`portals.ts`), and the floor's landing room and its hole must be in neither a pocket nor the track.

**What Vova said of both (1 January)**: the pockets become backrooms, furnished and decorated as floor 2 (Open plan, four rooms in the whole game); trains are dangerous, and a player hides in the corners the stepped wall leaves, so the tunnel is never lined smooth. 24 of the window's pockets have three rooms or more, 175 rooms between them. A floor has one look today (`themeOf(n)`, one shader a floor), so a second one on floor 20 is new work; a portal already draws two floors' looks at once (`shaderOf(n, air)`).

**Hiding in the corners** (`hiding.py`, 1,585 m of track, stations left out, each side by itself, a body 0.6 m wide). How near the walls come decides it, not the corners: as drawn, with 1 m between train and the nearest room edge, a body fits everywhere. With 10 cm it fits along 95% of the wall, the longest bare stretch is 48 m, and the farthest anyone is from a corner is 25 m, 7 s of running. A tunnel for a single track that tight: 97%, 10 m, 5 m.

**Warned of a train** (`warned.py`, the 72 km of exact borders eased by 8 rooms, no stations, a train at 50 km/h, the tight two-track tunnel, one wall by itself). Vova wants a honk or a light 10–15 s ahead, and the 7 s run as the challenge.

- **The long run is rare when every corner hides**: a body fits on 96% of the wall, 99% of it is within 0.7 s of a corner, and a bare stretch over 25 m comes once in 13 km of wall, over 50 m once in 48. The longest is 72 m. Keeping 1 m clear of the train (its wind) leaves 80%, over 25 m once in 1.3 km; 2 m leaves 60%, over 25 m once in 500 m.
- So a 7 s run as a habit takes corners left open on purpose, about 50 m apart, the rest filled. From the middle of such a stretch, warned 10 s ahead, a player may think for 1 s if they then run toward the train, 4.7 s if away from it; warned 15 s ahead, 6 and 9.7.
- **The bends hide the headlight**: it stays in sight from 144 m in the median (10 s), from 80 m in the worst 5% (6 s), from 278 m in the best 5% (20 s).
- Two tracks in one tunnel leave the other track free to step onto, so the run is needed only if the middle cannot be crossed (a live rail, a wall) or each track has a tunnel of its own; a single tunnel's numbers are much the same, its light in sight from 98 m in the median.

**Where the wall is bare** (`straights.py`, the same 72 km and tight tunnel). Vova's guess was that danger goes with straightness, corners being where a curve is fitted into squares. It goes with direction: the steps are 5 m / tan(angle) apart, so a straight track at a slant has corners all along and one that runs along the rows of rooms has none.

- By angle off the rows, the share of wall with nowhere to hide: 8.9% within 2°, 6.9% at 2–5°, 4.4% at 5–10°, 2.6% at 10–20°, 1.6% beyond. By how hard the track bends it hardly moves: 3.2% to 3.7%, and 5.3% on bends tighter than 150 m.
- All 11 bare stretches over 25 m lie, on average, within 1.5° of the rows.
- Within 10° of the rows lies 37% of the track: a run over 50 m once in 400 m, over 100 m once in 800 m, the longest 628 m. Within 5°, 18%: once in 800 m, once in 1.8 km, 305 m.
- **An idea, not Vova's yet**: pull the track straight along the rows wherever it nearly follows them already. Those stretches then have no corner at all, and nothing has to be filled with rubble; the light is seen from far off on them, and the bends keep their corners but hide the train.

**No metres on a map** (Vova, 1 January): a schema, if it tells distance at all, tells it in minutes or hours on foot, as the game's own map does (`src/cube/features/atlas/scale/model/scale.ts`), because "our" distances break the idea that it is all inside a 5 × 5 × 5 m cube. The pictures the board uses follow it; the older ones here do not.

**Everything from its place alone** (Vova, 1 January: the whole thing with every feature talked of, and later trains and timetables too, is to be worked out locally, with no knowledge of the whole map). What each part has to read:

- the lines: one town of 16 × 16 regions, from its own number and its four gates, each gate rolled for the side it is on (under 70 ms a town in the sketch, and it can be kept);
- a track: 32 rooms of border to either side, 64 at a turn;
- a station, its hall and its doors: the corner and the two tracks at it; a service passage: the opening and the track beside it;
- **whether a room is sealed off**: flood from it and stop after 32 rooms. The drawings flood from the picture's rim instead, which an endless floor has not got. Set against that (`render/pockets.py`), 6 rooms of 16,703 come out otherwise; the largest pocket has 25 rooms;
- a schema on a wall: as many towns as it shows.
- **What is not local is a line as a whole.** Each town's two through lines go on into the next towns without an end in sight, so nothing may ask a line for its name, its colour, its length or its terminus. A name or a colour has to belong to a town's stretch and change at the gate.
- **Trains, an idea of mine for later**: the clock belongs to the gates. Each gate rolls its own minute, a train passes it then and every so many minutes after, and a town, knowing both its gates and the run between them, has its trains wait the difference out at its stations. Any place then knows its next train from its own town, and no train is ever followed across the floor; a train's number, like a line's name, changes at the gate.

**How wide it is**: two tracks in one tunnel, one each way, 9 m in all. Every room that touches is taken whole, so wall to wall it is 15 m in the median, three rooms, and 10 to 17.5 in nine places of ten (`render/place.py`, the window's three tracks, stations left out).

**How high it is, and floor 21 below** (`src/cube/shared/lib/room-shape.ts`): slab to slab is 2.5 m, the ceiling 2.3. Each floor is half the size of the one over it, so floor 21, the nursery, is 1.25 m high in floor 20's metres, and the slab between the two is its own, 10 cm of ours. Whatever the track sinks by would come off the nursery's ceiling, twice over in the nursery's metres.

- **This run leaves floor 21 as it is, "a beautiful plot hole"** (Vova). So the depth costs nothing for now, and the track lies 1 m down all along the line, as in the renderings: a real platform's edge, with stairs at the service passages, which Vova likes. A track that dips only at platforms is out: "counternatural".
- The hole shows in one place only. Nobody sees floors 20 and 21 at once except at the one hatch between them (`src/cube/entities/world/wall/model/rooms.ts`, `withBelow`); elsewhere just the room numbers, `4k - 3` to `4k` under room `k`, give it away.
- **A line must not take or seal off a hatch's room**, neither the one with the hatch down nor the one under the hatch from floor 19. A hole in a bed a metre down would come out 25 cm over the nursery's floor, and whoever fell from floor 19 would be on the tracks through no fault of their own.
  - How likely: a line takes some 3.5 rooms per room of its length and seals off 0.8 more (the window's three), so with a quarter of the 64-room borders laid it is 1 in 25 for either hatch, 1 in 13 for the two.
  - Nobody has to know where the hatches are. The game asks of every room it draws whether it holds one (`holeQuarter`, `isLanding`: a SHA-256 of the room against the commitment), and a line can ask that of its own rooms: some 1,600 hashes for a stretch between two corners, 60 ms at the 27,000 a second Node makes them the game's way.
  - My proposal, not confirmed: a stretch that would take a hatch's room is not laid, and the line stops at a station on either side. The map on a station's wall shows too many stretches to ask for them all, so it draws the missing one as if it were there, which makes it a clue.
  - Finding the hatches outright is within reach of a machine like this one, at 13.5 million hashes a second on its four cores: floor 19's among 2^38 rooms in under 6 hours, floor 20's among 2^40 in under a day. Not run, as it would give the place away.

**Floor 21 later** (`nursery`; Vova, of the picture: "this is genius"): a toy railway on the nursery's floor just under the real line, its toy stations bearing the real ones' names, which makes the nursery a map of the metro and needs nothing but the line's own formula.

- It runs through small holes in the walls, so no wall has to be built otherwise (Vova): the train goes through and the player does not.
- Under the line one would crouch or crawl (Vova: 1 m here is 2 m there, "0.5 m left for crawling, could be legit"). The slab takes 20 cm of that, so 1 m leaves 30 cm; a track 90 cm down leaves the 50. The picture has 1.8 m, for a track 25 cm down.
- The toy rails can show what is above: a level crossing for a service passage, a buffer stop for a line's end.
- The toy train is nobody's design: three painted boxes on black wheels, made from scratch (`toy_train` in `render/nursery.py`). The game's must carry no toymaker's name or logo, nor copy one maker's particular engine.
- At 1.25 m the track bed would be floor 21's own floor, and its visitors could walk out onto the same rails at half the size. "Weirdness overload" (Vova).

A footbridge doesn't fit under the ceiling and an underpass would take all of the nursery's height, so there is no innocent way across but round a line's end, or through a portal.

**Every station its own** (Vova, 1 January: "make every platform procedurally different", as in the Moscow metro). `render/looks.py`'s `rolled(n)` throws for the colours (8 sets), the wall's pattern (6) with its medallions and dado, the lamps (5), the columns (4, in several sizes), the floor (4), the ceiling and the edge. It is a sketch of the idea, its station numbers picked in a row.

**Names** (`names.ts`; Vova: Dahnencode, six letters, "a bit of usual-station-name-likeness"). A station is a corner of the region grid, so its place is its number: the corner's place along the curve that fills the floor square by square, times a constant so that neighbours don't sound alike, taken out of the 4 million words of two whole syllables. Xezluk, Hezcod, Yorbip. A word comes up 17 times on the floor, the nearest two at least 758 corners apart, two days' walk.

- The second word is true where there is something to tell: Central is where a town's two long lines touch, Gate where a line leaves the town, End where it stops. Elsewhere it is thrown from fourteen that mean nothing (Park, Hill, Wharf).
- It says nothing of what the name of a line could be, a line not being local.
- "Dogbus Court" is a real one.

**The word for stepping on the tracks**: Vova wants one in place of both "sin", too harsh, and "crime", "a bit of a banal gta-ish air". My proposal is "trespass": railway signs say it, and so does the Lord's Prayer. Not answered yet.

**The schema on a wall** shows only the straightened lines (Vova, 1 January), never the bent ones beside them. `render/schema.py` draws one town and what is about it, every station named.

**Not in this run** (Vova, 1 January): killing trains, or any trains, there being no moving parts yet. For later: the backrooms hold goods of better odds or value, since players risk their lives to get there; stepping onto the tracks is a sin, since a player dies only of their own; and perhaps sins are to be called crimes. Being on the tracks is what counts, whether by a service passage or off a platform: a train kills there either way.

What the track does to getting about is not measured: the times above are in the maze as it is, no room taken out of it.

## The scripts

All run from the repository's root, by seed, so a run repeats; each is given its seconds, and four seeds at once fit this container's four cores.

- `walk.ts` (with `floor.ts` and `players.ts`) times the players, `sum.py` sums them up.
- `openings.ts` counts a region's ways out.
- `trace.ts` traces borders and checks them against the game: 1,500 of 1,500 places right at 1.28 km, 300 of 300 at 10 km.
- `draw-middle.py <rooms> [<view>]` draws the middle of the floor cut to regions of 256, 128 or 64 rooms: `floor-20-middle-1km.webp`, `-128-rooms-41km`, `-64-rooms-41km` (drawn 3,900 pixels wide) and `-64-rooms-10km`, a close-up of 2,048 rooms. Its input is four traces, 80 s all at once: `trace.ts trace tmp/regions/m-<axis>-<from>.bin <axis> 64 16 <from> <to> 256000 268288 4`, axes 0 and 1, lines 4000 to 4097 and 4097 to 4193. 400 of 400 places on borders checked right at 64 rooms, and at 128.
- `lines.ts 126 130 > tmp/regions/lines.json`, then `draw-lines.py`, draws the railways over the same traces; `reach.ts <seed> <seconds>` times the players to them, and `reach.ts sum <file>…` sums them up.
- `touching.ts 253 259 1 > <json>`, then `draw-touching.py <json> <out> 16`, draws the network that touches, and counts where eased tracks cross (none; 153 with the lines cut at each town's side and run up to the corners). `tracks.py` eases borders into tracks.
- `draw-track-rooms.py <rooms.ts's JSON> <out> <close-up> touch|cross [<turn> [<passage>]]` lays tracks through the blank's real rooms. It needs the exact borders: `trace.ts trace tmp/regions/w2-0.bin 0 128 1 2064 2070 260224 261376 2` and `… w2-1.bin 1 128 1 2035 2042 264064 264960 2`, a few seconds each.
- `hiding.py <rooms.ts's JSON>` finds where a body can stand clear of a train along those same tracks.
- `warned.py [<metres to keep clear of the train>]` times a warned player's run to a corner, and how far off a train is seen, over the 72 km in `w2-*.bin`.
- `straights.py` sets the bare wall against the track's direction and its bends, over the same 72 km.
- `names.ts <tx> <ty> > tmp/regions/names.json` names the stations of a town and its eight neighbours; the schema is of 255 255.
- `render/views.py <out> <width> <samples> <view>…` takes the renderings in Blender (`pip install bpy shapely scipy OpenEXR` on Python 3.13; 2 to 4 minutes a view at 1,200 pixels and two at a time). `place.py` has the blank's real rooms and tracks, `sets.py` the tunnel, the office and floor 20's rooms, `station.py` and `looks.py` the stations, `nursery.py` floor 21, `paint.py` the surfaces, `lens.py` the game's lens. It needs `rooms.json` and `w2-*.bin` as `draw-track-rooms.py` does, and for `map` first `render/schema.py tmp/regions/names.json tmp/regions/schema.png`. **Only the rooms, walls, doors and tracks are the game's own**: its surfaces are formulas the graphics card works out, and here they are painted over by eye from its pictures. `plan.py` draws a plan to find a place for the camera on; `pockets.py` and `place.py` alone print the numbers above.
- `rooms.ts <x> <y> <wide> <high> > <json>`, then `draw-rooms.py <json> <out>`, draws any window's real walls.
- `spacing.py <rooms>…` measures from the same traces how unevenly the bending spaces the regions.
- `draw-regions.py` draws the whole floor's 10 km regions and a close-up. **It has never been run**, and neither have all its traces: `o-<axis>-<from>.bin` with `<axis> 2048 256 <from> <to> 0 524288 7`, lines 1–65, 65–129, 129–193, 193–256; and `c-<axis>-<from>.bin` with `<axis> 512 32 <from> <to> 243712 280576 4`, lines 476–495, 495–513, 513–531, 531–549. They take several minutes.
