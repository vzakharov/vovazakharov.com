> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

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
  that room's corner too. The corner goes to the corridor. A restroom keeps its
  corners.
- **Opened**: a sealed corner whose point no other wall reaches goes to the room
  behind it.
- **Gone**: the halves of the walls around a taken or an opened corner, and the
  half of a wall that would be left with a free end. A point with no wall left
  loses its pillar.

So the answer for a room needs only the walls a few rooms around it, is the same
for everyone, and needs no floor-wide pass.

**A hole never lies under a slanted wall.** Each floor has one hole, in one
quarter of one room, and its place is a secret that is only worked out by
hashing. Where that quarter is a cut corner, the hole is in the room's opposite
quarter, or the first whole one after it. The map draws the slants by the rule
alone, so it gives nothing away.

## Steps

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
   room a player is told they are in.
6. **Signs** — in every dead end the sign hangs on the wall just inside the
   entrance, never on a post. Sold rooms' signs move with it: the place kept in
   the ledger still loads but is no longer read.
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

- A corner two rooms for sale could both take goes by the rule above, never to
  whoever buys first.
- A room costs the same with a bite taken out of it, or with a corner added.

## DRY notes

- **One home for the shape.** Walls drawn, walls bumped into, sight, furniture
  and the map all read `slants`; none works out for itself which half stands.
  The rough version kept a plan per eye, eight rooms around it; that goes, for
  the per-point rule needs no eye.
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
