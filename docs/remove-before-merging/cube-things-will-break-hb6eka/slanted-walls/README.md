# Slanted walls: what is agreed, and the rough version

Groundwork for a `/task` the operator means to start. No code in `src/` has
changed for it.

## Agreed with the operator

- **The cut**: a slanted wall joins the middles of existing walls (2.5 m),
  making a 7 m wide diagonal corridor. It goes on rooms open on exactly two
  adjacent sides, with no door and not a restroom, that stand in line along a
  diagonal with another of the same turn, or in a staircase of three or more.
- **Loose bits go**: a sealed triangle whose corner holds no other wall opens to
  the rooms behind it, and a half wall with a free end is removed, its bare
  corner pillar too.
- **Rooms for sale stay for sale.** The buyer gets the room as slanted, the
  triangle opened into it included.
- **Rooms already sold change shape like any other**, and nothing here can take
  one away.
- **The "for sale" sign hangs on the wall just inside the entrance**, in every
  dead end. Never on a post: too obtrusive.
- **The map draws the real outlines** too.
- **"Things will break"** is in `src/cube/CLAUDE.md` on this branch and ships
  with this work, without a PR of its own.

## Suggested, not yet answered

- A sold room's sign moves with the others. The ledger stores where it hung
  (`mount`), and `lotSign` reads it from there.
- Where two rooms for sale adjoin one opened triangle, the maze decides by a
  fixed rule, never by who buys first.
- Half-octagons: two rooms side by side with a closed back wall get their two
  far corners slanted, the triangles sealed, no neighbour touched. About one
  room in 80 starts such a pair with both fronts open; a random quarter of them
  gives one per 300 rooms or so. The operator likes the look of the airport one.

## What it costs

- Which room a point is in, on the page and on the server: the floor either side
  of a slanted wall belongs to different rooms. One description of a room's
  shape should serve walls, map, the owner's green line and that lookup.
- Bodies, beings and line of sight have to know slanted and half walls. Straight
  lines between room centres stay clear.
- Holed and landing rooms are never slanted. Furniture has to be placed anew in
  slanted rooms.
- Lamps that hang on the slanted line go; wall patterns stretch by 6% to whole
  panels; on the parking level the sign lands on the painted number.

## The rough version

`prototype.patch.gz` draws all of the above but the map, the furniture and the
owner's line, and changes only the picture: bodies still meet the old walls. It
applies to cb59bbf480, in a scratch clone rather than here:

```bash
gunzip -c prototype.patch.gz | git apply
pnpm exec tsx scripts/shaders-codegen.ts
```

The page draws slanted walls once `globalThis.__slant` is true.
`src/cube/scripts/slant-shoot.ts` in it shoots before and after; its siblings
find spots and count. `drawings.tar.gz` holds the scripts that drew the floor
plans.
