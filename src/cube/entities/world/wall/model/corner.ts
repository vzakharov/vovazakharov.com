import {
  type DoorWall,
  type InRoom,
  type Room,
  type Spotted,
  STEPS,
} from '../../room';

/**
 * The corners of a room, clockwise seen from above from the south-east one:
 * each lies between the side of `STEPS` with its number and the next side.
 */
export const CORNERS = [0, 1, 2, 3] as const;
export type Corner = (typeof CORNERS)[number];

/** `corner`, or a side by its number, `quarters` of a turn on. */
export const turnedCorner = (corner: Corner, quarters: number): Corner =>
  CORNERS[(((corner + quarters) % 4) + 4) % 4] ?? corner;

/** Each corner's place in its room's frame. */
export const CORNER_AT: Readonly<Record<Corner, InRoom>> = {
  0: { u: 1, v: 1 },
  1: { u: 0, v: 1 },
  2: { u: 0, v: 0 },
  3: { u: 1, v: 0 },
};

/** The middle of each side, by its number, in its room's frame. */
export const SIDE_MIDDLE: Readonly<Record<Corner, InRoom>> = {
  0: { u: 1, v: 0.5 },
  1: { u: 0.5, v: 1 },
  2: { u: 0, v: 0.5 },
  3: { u: 0.5, v: 0 },
};

/** The two ends of the slanted wall across `corner` of a room, clockwise, in its frame. */
export const slantLine = (corner: Corner): readonly [InRoom, InRoom] => [
  SIDE_MIDDLE[corner],
  SIDE_MIDDLE[turnedCorner(corner, 1)],
];

/** The point of the floor's grid at `corner` of a room, where four rooms meet, by the room south-east of it. */
export const cornerPoint = ({ n, x, y }: Room, corner: Corner): Room => {
  const { u, v } = CORNER_AT[corner];
  return { n, x: x + BigInt(u), y: y + BigInt(v) };
};

/** The room, on its floor or off it, whose `corner` is at a point as `cornerPoint` gives it. */
export const roomAround = ({ n, x, y }: Room, corner: Corner): Room => {
  const { u, v } = CORNER_AT[corner];
  return { n, x: x - BigInt(u), y: y - BigInt(v) };
};

/** The room that meets `room` at `corner` alone. */
export const roomAcross = (room: Room, corner: Corner): Room =>
  roomAround(cornerPoint(room, corner), turnedCorner(corner, 2));

/** The two halves of a wall: the one at its north or west end, and the other. */
export type Half = 0 | 1;
export const HALVES = [0, 1] as const satisfies readonly Half[];

/** The point `wall` ends on past `half` of it. */
export const endOf = ({ n, x, y, isEast }: DoorWall, half: Half): Room =>
  isEast
    ? { n, x: x + 1n, y: y + BigInt(half) }
    : { n, x: x + BigInt(half), y: y + 1n };

/** Which half of the wall on `side` of a room ends at the room's `corner`, one of that side's two. */
export const halfAt = (side: Corner, corner: Corner): Half => {
  const { u, v } = CORNER_AT[corner];
  return (STEPS[side][0] === 0 ? u : v) === 1 ? 1 : 0;
};

/** What a slanted wall makes of a corner of a room: whose its floor is, null where it is walled in. */
export type Cut = { corner: Corner; beyond: Room | null };

/** Where the walls of a floor slant, and which of its closed walls gave way to them. */
export type Slants = {
  /** The corners of `room` that a slanted wall runs across, from the middle of one side to the middle of the next. */
  cutsOf: (room: Room) => readonly Cut[];
  /** Whether `half` of `wall`, a closed one, is still there. */
  stands: (wall: DoorWall, half: Half) => boolean;
  /** Whether the walls that met at `point` are all gone, and its pillars with them. */
  isBare: (point: Room) => boolean;
};

/** Whatever has slanted walls, by where they are. */
export type Slanted = { slants: Slants };

/** Those of a floor with no slanted wall. */
export const STRAIGHT: Slants = {
  cutsOf: () => [],
  stands: () => true,
  isBare: () => false,
};

/** Whether `at`, a point of a room, lies past the slanted wall across `corner`, or less than `off` room sides short of it. */
export function isPast({ u, v }: InRoom, corner: Corner, off = 0): boolean {
  const at = CORNER_AT[corner];
  return Math.abs(u - at.u) + Math.abs(v - at.v) < 0.5 + off * Math.SQRT2;
}

/** The room whose floor `at` is on: that of its square, or the one behind a slanted wall `at` lies past. */
export function standsOn({ cutsOf }: Slants, at: Spotted): Room {
  const past = cutsOf(at).find(({ corner }) => isPast(at, corner));
  return past?.beyond ?? at;
}
