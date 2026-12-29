import { bitsOf, type Sides } from '@/cube/shared/lib/sides';

/**
 * The nine rooms a room tells its faces of, itself in the middle: how many
 * rooms east and south of it each is, row by row from the north-west one.
 */
export const NINE_ROOMS = ([-1, 0, 1] as const).flatMap((south) =>
  ([-1, 0, 1] as const).map((east) => [east, south] as const),
);

/** Two halves of a wall: the one at its north or west end, and the other. */
type Half = 0 | 1;

/**
 * Where walls stand in the nine rooms about one, its own among them, each room
 * by how many rooms east and south of it it is. Sides go east, south, west,
 * north; corner `c` lies between side `c` and side `c + 1`, so south-east
 * comes first.
 */
export type WallsAround = {
  /** Whether half of the wall on a room's east side stands. */
  standsEast: (east: number, south: number, half: Half) => boolean;
  /** Whether half of the wall on a room's south side stands. */
  standsSouth: (east: number, south: number, half: Half) => boolean;
  /** The corners of a room that a slanted wall runs across. */
  cuts: (east: number, south: number) => Sides;
  /** The room's own corners its floor goes on past, up to the slanted wall of the room across. */
  past: Sides;
};

/** `WallsAround` as a vertex holds it. */
export type WallWords = {
  /** The halves of the walls between the nine rooms, then the room's own cuts, then the corners it goes past. */
  wallBits: number;
  /** The cuts of the eight rooms around. */
  cutBits: number;
};

/** The halves along one line between rooms, and those of the lines one way. */
const ALONG = 6;
const ONE_WAY = 2 * ALONG;
const CUTS_SHIFT = 2 * ONE_WAY;
const PAST_SHIFT = CUTS_SHIFT + 4;

/** What of `WallsAround` the shader reads, in its words. */
export function wallWords({
  standsEast,
  standsSouth,
  cuts,
  past,
}: WallsAround): WallWords {
  let walls = (bitsOf(cuts(0, 0)) << CUTS_SHIFT) | (bitsOf(past) << PAST_SHIFT);
  for (const line of [0, 1]) {
    for (const along of [0, 1, 2]) {
      for (const half of [0, 1] as const) {
        const at = line * ALONG + along * 2 + half;
        if (standsEast(line - 1, along - 1, half)) walls |= 1 << at;
        if (standsSouth(along - 1, line - 1, half))
          walls |= 1 << (ONE_WAY + at);
      }
    }
  }
  let around = 0;
  const others = NINE_ROOMS.filter(
    ([east, south]) => east !== 0 || south !== 0,
  );
  for (const [place, [east, south]] of others.entries()) {
    around |= bitsOf(cuts(east, south)) << (4 * place);
  }
  return { wallBits: walls >>> 0, cutBits: around >>> 0 };
}

/** The readers of `wallWords` a floor's WGSL calls. */
export const AROUND_WGSL = /* wgsl */ `
/// Where the room \`by\` rooms east and south of the point's, no farther than
/// one each way, is among the nine about it, row by row from the north-west.
fn slotOf(by: vec2i) -> u32 {
  return u32(by.y * 3 + by.x + 4);
}

/// Whether half a wall stands between two of the nine rooms: on a line
/// crossed going east (\`axis\` 0) or south (1), the room's own west or north
/// side (\`line\` 0) or its east or south one (1), \`at\` halves along it from
/// the far end of the room before the point's.
fn standsAt(s: Surf, axis: u32, line: u32, at: u32) -> bool {
  return extractBits(s.walls, axis * ${String(ONE_WAY)}u + line * ${String(ALONG)}u + at, 1u) == 1u;
}

/// The corners of the room \`by\` rooms away that a slanted wall runs across,
/// a bit to a corner, by the numbers cornerToward gives them.
fn cutsOf(s: Surf, by: vec2i) -> u32 {
  if (any(abs(by) > vec2i(1))) {
    return 0u;
  }
  let slot = slotOf(by);
  if (slot == 4u) {
    return extractBits(s.walls, ${String(CUTS_SHIFT)}u, 4u);
  }
  return extractBits(s.around, 4u * (slot - u32(slot > 4u)), 4u);
}

/// Whether a slanted wall runs across corner \`corner\` of the room \`by\`
/// rooms away.
fn isCutAt(s: Surf, by: vec2i, corner: u32) -> bool {
  return extractBits(cutsOf(s, by), corner, 1u) == 1u;
}

/// Whether the room's floor goes on past its corner \`corner\`, up to the
/// slanted wall of the room across.
fn goesPast(s: Surf, corner: u32) -> bool {
  return extractBits(s.walls, ${String(PAST_SHIFT)}u + corner, 1u) == 1u;
}
`;
