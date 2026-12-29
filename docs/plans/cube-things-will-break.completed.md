# Slanted walls in the cube

The maze is full of staircases: a room open to the south and west, then one open
to the north and east, and so on, which on the map read as one diagonal path and
in the game as a string of corners. Such a run gets slanted walls, from the
middle of one wall (2.5 m) to the middle of the next, and becomes a diagonal
corridor 7 m wide.

What was agreed, with the drawings and a throwaway version in the real game, is
in
`docs/remove-before-merging/cube-things-will-break-hb6eka/slanted-walls/README.md`.
This plan is how it is built for real, in one piece and one PR.

## The rule

A room is **cut** when it is open on exactly two sides, next to each other, has
no door and is no restroom, and either the next room along its diagonal bends
the same way or it is one of three bends in a row. Its slanted wall seals off
the corner between its two closed sides.

Everything else follows at one grid point at a time, from the four rooms that
meet there:

- **Taken**: both neighbours of a room are cut and in line, so the line crosses
  that room's corner too. A restroom keeps its corners.
- **Opened**: a sealed corner whose point no other wall reaches is open to the
  rooms behind it.
- **Whose it is**: a corner taken or opened goes to one of the two rooms that
  share a side with the one that lost it: to the one bought first, and while
  neither is, to a dead end, or else to the first of them clockwise. So a room's
  floor is always one piece, and a buyer has all of what they see before them.
- **Gone**: the halves of the walls around a taken or an opened corner, and the
  half of a wall that would be left with a free end. A point with no wall left
  loses its pillar.

So the answer for a room needs only the walls a few rooms around it and who
bought which first, is the same for everyone, and needs no floor-wide pass. The
walls themselves follow from the maze alone.

**A hole never lies under a slanted wall.** Each floor has one hole, in one
quarter of one room, and its place is a secret that is only worked out by
hashing. Where that quarter is a cut corner, the hole is in the room's opposite
quarter, or the first whole one after it. The map draws the slants by the rule
alone, so it gives nothing away.

**The way back.** The repository variable `CUBE_SLANTS` set to `off`, and a
deploy, make every wall straight again and put the holes back under their old
corners. The "for sale" sign by the entrance is the one thing that stays.

## Steps

All built, with their tests, and looked at on twenty-six floors.

1. **The model** — `entities/world/wall/model/`: `slant.ts` (which rooms are
   cut, what each corner of a room is, which half walls stand, which points are
   bare, whose a point of the floor is), carried by the maze's `Laid` walls as
   `slants`, optional on `Walls` so that walls without any stay as they are.
   `hole.ts` moves a hole off a cut corner. Tests on small hand-made mazes and
   over patches of the planted one.
2. **Sight** — `rooms.ts`: an eye sees through half walls that are gone and into
   the corner that is open to it.
3. **What is drawn** — half walls, slanted walls with two faces, floors and
   ceilings split between the two rooms, no pillar at a bare point:
   `place/model/{geometry,slab}.ts`.
4. **What bodies walk into** — `features/player/body`: the same half walls and
   slants, for players and for what they throw. The beings' paths on the server
   are checked against them.
5. **Whose the floor is** — a point in a corner belongs to the room the corner
   went to: the offer on the wall, the owned floor's mark, the map's border, the
   room a player is told they are in. A player's own rooms have a green line
   round them, and anybody else's a faint silver one.
6. **Signs** — in every dead end the sign hangs on the wall just inside the
   entrance, never on a post. In a room with more ways in it hangs on a slanted
   wall where the straight one by the entrance is gone, and on a post only where
   the room is for sale and has no wall at all. Sold rooms' signs move with it:
   the place kept in the ledger still loads but is no longer read. Of the rooms
   one player bought that open into one another, a shared corner included, only
   the last that has a wall for a plaque says whose they are: a plaque never
   stands on a post.
7. **Furniture and happenings** — nothing stands in a cut corner or hangs on a
   half wall that is gone; what crosses a room keeps clear of the slants.
8. **Light and patterns** — a room's light stops at the slant, corner shading
   and wall patterns follow it: the shaders of the throwaway version, ported.
9. **The map** — the corner map and the atlas draw the real outlines: walls,
   rooms, the light on them, owners' borders, and what the player's look
   reaches.
10. **Looking at it** — before and after in the airport, the hotel and a floor
    of the maze's upper part, and walking into a slanted wall on both sides.

## Settled without an answer

- What only asks whether a slanted wall is between two points reads the maze's
  own `slants`: whose the corner is changes nothing there.
- Whatever a bought room opens onto, a shared corner included, is for sale to
  its owner alone, and between rooms of two owners to nobody: a stranger who
  could buy it would wall the owner in.
- "Your rooms" and the cameras count two rooms that share a corner as one home.
- A room costs the same with a bite taken out of it, or with a corner added.

## DRY notes

- **One home for the shape.** Walls drawn, walls bumped into, sight, furniture
  and the map all read `slants`; none works out for itself which half stands.
  The rough version kept a plan per eye, eight rooms around it; that goes, for
  the per-point rule needs no eye.
- **One home for whose a corner is.** `boughtFirst` lays the order of purchases
  over the maze's `slants`, and the floor, the signs, the map's border, the tax
  and the beings all read what it gives.
- **Reused**: `memo` for keeping answers, `wall()` and `leaning()` for upright
  faces, `level()` for whole floors and ceilings, `closestOn` for collisions
  with any segment, `ringsFrom` and the arc narrowing in `rooms.ts`.
- **Shared by the map and the game**: the outline of a room (its corners in
  turn, cut or whole) is one function, which the floor, the map's lit squares
  and the border of an owned room all draw from.
- **Kept apart**: the shaders hold the slant's line as arithmetic of their own,
  since a shader cannot call the model. They get the model's answer packed in a
  word per vertex, so the rule itself is not written twice.
- **Not shared**: corridors on the hide-and-seek page have levels of their own
  and no slants.
