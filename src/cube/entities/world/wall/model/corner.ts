import {
  type DoorWall,
  type InRoom,
  type Room,
  type Spotted,
  stepped,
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

/** The two rooms, on its floor or off it, that share a side with `room` and meet it at `corner`, clockwise. */
export const roomsBeside = (
  room: Room,
  corner: Corner,
): readonly [Room, Room] => [
  stepped(room, STEPS[corner]),
  stepped(room, STEPS[turnedCorner(corner, 1)]),
];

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

/** Whatever is at a corner of a room. */
export type WithCorner = { corner: Corner };

/** What a slanted wall makes of a corner of a room: which room beside has its floor, null where it is walled in. */
export type Cut = WithCorner & { beyond: Room | null };

/** Which of `cuts`, each across a corner of one room, is across `corner`. */
export const cutOn = <C extends WithCorner>(
  cuts: readonly C[],
  corner: Corner,
): C | undefined => cuts.find((cut) => cut.corner === corner);

/** Where the walls of a floor slant, and which of its closed walls gave way to them. */
export type Slants = {
  /** The corner of `room` that a slanted wall runs across, from the middle of one side to the middle of the next: one at the most. */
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

/** How far in front of the slanted wall across `corner` a point of a room is, in room sides, from the middle of its thickness: less than nothing past that. */
export function beforeSlant({ u, v }: InRoom, corner: Corner): number {
  const at = CORNER_AT[corner];
  return (Math.abs(u - at.u) + Math.abs(v - at.v) - 0.5) / Math.SQRT2;
}

/** Whether `at`, a point of a room, lies past the slanted wall across `corner`, or less than `off` room sides short of it. */
export function isPast(at: InRoom, corner: Corner, off = 0): boolean {
  return beforeSlant(at, corner) < off;
}

/** Which of `cuts`, a room's, `at` in it lies past. */
export const cutPast = <C extends WithCorner>(
  cuts: readonly C[],
  at: InRoom,
): C | undefined => cuts.find(({ corner }) => isPast(at, corner));

/** The room whose floor `at` is on: that of its square, or, past a slanted wall, the one its `Cut` gives the corner to. */
export const standsOn = ({ cutsOf }: Slants, at: Spotted): Room =>
  cutPast(cutsOf(at), at)?.beyond ?? at;

/**
 * The rooms `room` shares a corner's floor with: a corner given to one of the
 * two rooms beside it is open to them both.
 */
export const throughCorners = ({ cutsOf }: Slants, room: Room): Room[] =>
  CORNERS.filter((corner) => {
    const point = cornerPoint(room, corner);
    return [1, 3].some((quarters) => {
      const own = turnedCorner(corner, quarters);
      const cut = cutOn(cutsOf(roomAround(point, own)), own);
      return cut !== undefined && cut.beyond !== null;
    });
  }).map((corner) => roomAcross(room, corner));

/** Whether `at` is on another room's floor than its square's: nothing of the square's is in reach from there. */
export const isAcross = (slants: Slants, at: Spotted): boolean =>
  standsOn(slants, at) !== at;

/**
 * `at` told by the room whose floor it is on, which is where one walks to it
 * from: for a place past a slanted wall `u` and `v` are past that room's edges.
 */
export function onItsFloor(slants: Slants, at: Spotted): Spotted {
  const { n, x, y } = standsOn(slants, at);
  const [east, south] = [Number(at.x - x), Number(at.y - y)];
  return { n, x, y, u: at.u + east, v: at.v + south };
}

/** `at`, a place in a room, brought straight out from the slanted wall across `corner` where it is less than `clear` room sides before it. */
export function offSlant<At extends InRoom>(
  at: At,
  corner: Corner,
  clear: number,
): At {
  const short = clear - beforeSlant(at, corner);
  if (short <= 0) return at;
  const { u, v } = CORNER_AT[corner];
  const [east, south] = [1 - 2 * u, 1 - 2 * v];
  return {
    ...at,
    u: at.u + east * short * Math.SQRT1_2,
    v: at.v + south * short * Math.SQRT1_2,
  };
}

/**
 * `at` where a body can walk from: one that a slanted wall has walled in comes
 * out in front of it, `clear` room sides off.
 */
export function outOfWalls<P extends Spotted>(
  { cutsOf }: Slants,
  at: P,
  clear: number,
): P {
  const cut = cutsOf(at).find(
    ({ corner, beyond }) => beyond === null && isPast(at, corner, clear),
  );
  return cut === undefined ? at : offSlant(at, cut.corner, clear);
}
