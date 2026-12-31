/**
 * The nine rooms a room tells its faces of, itself in the middle: how many
 * rooms east and south of it each is, row by row from the north-west one.
 */
export const NINE_ROOMS = ([-1, 0, 1] as const).flatMap((south) =>
  ([-1, 0, 1] as const).map((east) => [east, south] as const),
);

/** Two halves of a wall: the one at its north or west end, and the other. */
type Half = 0 | 1;

/** One of a room's sides, or of its corners. */
type Numbered = 0 | 1 | 2 | 3;

/** A slanted wall across a corner of a room. */
type Slant = {
  corner: Numbered;
  /**
   * The side of that room, one of the two the wall joins, whose neighbour has
   * the floor behind the wall; null for a corner walled in.
   */
  givenThrough: Numbered | null;
};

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
  /** The slanted wall of a room, which has one at the most. */
  slant: (east: number, south: number) => Slant | null;
};

/** `WallsAround` as a vertex holds it. */
export type WallWords = {
  /** The halves of the walls between the nine rooms, then the room's own slant. */
  wallBits: number;
  /** The slants of the eight rooms around. */
  slantBits: number;
};

/** The halves along one line between rooms, and those of the lines one way. */
const ALONG = 6;
const ONE_WAY = 2 * ALONG;
const OWN_SLANT_SHIFT = 2 * ONE_WAY;

/** The bits of a slant: its corner's number, from `FATE_SHIFT` up what becomes of the floor behind it, 0 for no slant at all. */
const SLANT_BITS = 4;
const FATE_SHIFT = 2;
const WALLED_IN = 1;
const GIVEN = 2;

const slantBitsOf = (slant: Slant | null): number => {
  if (slant === null) return 0;
  const { corner, givenThrough } = slant;
  const fate =
    givenThrough === null ? WALLED_IN : GIVEN + Number(givenThrough !== corner);
  return (fate << FATE_SHIFT) | corner;
};

/** What of `WallsAround` the shader reads, in its words. */
export function wallWords({
  standsEast,
  standsSouth,
  slant,
}: WallsAround): WallWords {
  let walls = slantBitsOf(slant(0, 0)) << OWN_SLANT_SHIFT;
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
    around |= slantBitsOf(slant(east, south)) << (SLANT_BITS * place);
  }
  return { wallBits: walls >>> 0, slantBits: around >>> 0 };
}

/** The readers of `wallWords` a floor's WGSL calls. */
export const AROUND_WGSL = /* wgsl */ `
/// Where the room \`by\` rooms east and south of the point's, no farther than
/// one each way, is among the nine about it, row by row from the north-west.
fn slotOf(by: vec2i) -> u32 {
  return u32(by.y * 3 + by.x + 4);
}

/// The bit of the walls' word that the halves along a line start from, the
/// line told as standsAt is.
fn lineAt(axis: u32, line: u32) -> u32 {
  return axis * ${String(ONE_WAY)}u + line * ${String(ALONG)}u;
}

/// Whether half a wall stands between two of the nine rooms: on a line
/// crossed going east (\`axis\` 0) or south (1), the room's own west or north
/// side (\`line\` 0) or its east or south one (1), \`at\` halves along it from
/// the far end of the room before the point's.
fn standsAt(s: Surf, axis: u32, line: u32, at: u32) -> bool {
  return extractBits(s.walls, lineAt(axis, line) + at, 1u) == 1u;
}

/// Which halves stand of the wall along one room's side of such a line, the
/// room \`along\` rooms along it from the point's: 1 for the first half, 2 for
/// the other, 3 for the whole wall.
fn halvesAt(s: Surf, axis: u32, line: u32, along: i32) -> u32 {
  return extractBits(s.walls, lineAt(axis, line) + 2u * u32(along + 1), 2u);
}

/// The slanted wall of the room \`by\` rooms away, 0 for none: read with the
/// functions below.
fn slantOf(s: Surf, by: vec2i) -> u32 {
  if (any(abs(by) > vec2i(1))) {
    return 0u;
  }
  let slot = slotOf(by);
  if (slot == 4u) {
    return extractBits(s.walls, ${String(OWN_SLANT_SHIFT)}u, ${String(SLANT_BITS)}u);
  }
  return extractBits(s.around, ${String(SLANT_BITS)}u * (slot - u32(slot > 4u)), ${String(SLANT_BITS)}u);
}

/// No corner of a square: the number after its corners'.
const NO_CORNER = 4u;

/// The corner of the room \`by\` rooms away that a slanted wall runs across, by
/// the numbers cornerToward gives them, NO_CORNER for a room with none.
fn cutCorner(s: Surf, by: vec2i) -> u32 {
  let slant = slantOf(s, by);
  return select(slant & 3u, NO_CORNER, slant == 0u);
}

/// Whether a slanted wall runs across corner \`corner\` of the room \`by\`
/// rooms away.
fn isCutAt(s: Surf, by: vec2i, corner: u32) -> bool {
  return cutCorner(s, by) == corner;
}

/// Whether the floor behind the slanted wall of the room \`by\` rooms away is a
/// neighbour's, the one through that room's side givenThrough.
fn isGiven(s: Surf, by: vec2i) -> bool {
  return slantOf(s, by) >> ${String(FATE_SHIFT)}u >= ${String(GIVEN)}u;
}

fn givenThrough(s: Surf, by: vec2i) -> u32 {
  let slant = slantOf(s, by);
  return (slant + ((slant >> ${String(FATE_SHIFT)}u) - ${String(GIVEN)}u)) & 3u;
}
`;
