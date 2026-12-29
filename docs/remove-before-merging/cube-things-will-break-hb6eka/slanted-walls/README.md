# Slanted walls: what is agreed, and the rough version

## Agreed with the operator

- **The cut**: a slanted wall joins the middles of existing walls (2.5 m),
  making a 7 m wide diagonal corridor. It goes on rooms open on exactly two
  adjacent sides, with no door and not a restroom, that stand in line along a
  diagonal with another of the same turn, or in a staircase of three or more.
  Every slant arises from this rule: the maze's own staircases, nothing added
  for looks.
- **Loose bits go**: a sealed triangle whose corner holds no other wall opens to
  the rooms behind it, and a half wall with a free end is removed, its bare
  corner pillar too.
- **Rooms for sale stay for sale.** The buyer gets the room as slanted, the
  triangle opened into it included: of the two rooms beside one, whichever is
  bought first has all of it.
- **Anybody else's bought rooms have a border too**, faint and silver, where
  one's own is green.
- **Rooms already sold change shape like any other**, and nothing here can take
  one away.
- **The "for sale" sign hangs on the wall just inside the entrance**, in every
  dead end. Never on a post: too obtrusive. Where the wall there slants, it
  hangs on that.
- **One "property of" plaque** for any number of rooms of one player that open
  into one another: in the last bought that doesn't need a post for it.
- **The rooms beside a bought one are for its owner alone**, through an opening
  or a shared open corner: whoever else bought one would lock them in. An unsold
  room next door is the lesser evil. One between the rooms of two owners is for
  sale to nobody.
- **"Your rooms" shows as one home** the rooms that look adjoined, two that
  share an open corner among them.
- **The map draws the real outlines** too.
- **"Things will break"** is in `src/cube/CLAUDE.md` on this branch and ships
  with this work, without a PR of its own.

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
