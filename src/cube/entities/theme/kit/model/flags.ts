import { NINE_ROOMS } from './around';

/**
 * What a room may be, in the order the shader counts them: one of the maze's
 * own, a restroom, or the metro's: a station's with a track's pit through it, a
 * tunnel's, a station's with none.
 */
const ROOM_KINDS = ['maze', 'restroom', 'pit', 'tunnel', 'station'] as const;

/** What a room tells the faces in it besides where its walls stand. */
export type RoomState = {
  /**
   * Whether the lamps of the room `east` and `south` rooms from it work, no
   * farther than one each way: its own at none, never past the floor's edge.
   */
  isLit: (east: number, south: number) => boolean;
  /** Which of its kind's looks it has, under `MOST_LOOKS`; 0 for a room of a kind with one. */
  lookNumber: number;
  roomKind: (typeof ROOM_KINDS)[number];
};

const KIND_SHIFT = NINE_ROOMS.length;
const KIND_BITS = 3;
const LOOK_SHIFT = KIND_SHIFT + KIND_BITS;
const LOOK_BITS = 32 - LOOK_SHIFT;
/** How many looks a kind of room may have. */
export const MOST_LOOKS = 2 ** LOOK_BITS;

/** `RoomState` as the shader reads it: a bit for each room's lamps, then those of its kind, then its look's. */
export function roomFlags({ isLit, roomKind, lookNumber }: RoomState): number {
  let flags =
    (ROOM_KINDS.indexOf(roomKind) << KIND_SHIFT) | (lookNumber << LOOK_SHIFT);
  for (const [place, [east, south]] of NINE_ROOMS.entries()) {
    if (isLit(east, south)) flags |= 1 << place;
  }
  return flags >>> 0;
}

const at = (roomKind: RoomState['roomKind']): string =>
  `${String(ROOM_KINDS.indexOf(roomKind))}u`;

/** The flag readers a floor's WGSL calls, over the same bits. */
export const FLAGS_WGSL = /* wgsl */ `
/// 1 where the lamps of the room \`by\` rooms east and south of the point's
/// work, 0 where they have failed or it is not one of the nine about it.
fn litAt(s: Surf, by: vec2i) -> f32 {
  if (any(abs(by) > vec2i(1))) {
    return 0.0;
  }
  return f32(extractBits(s.flags, slotOf(by), 1u));
}

/// What the room is, by its place among its kinds.
fn kindOf(s: Surf) -> u32 {
  return extractBits(s.flags, ${String(KIND_SHIFT)}u, ${String(KIND_BITS)}u);
}

/// Whether the room is a restroom.
fn inRestroom(s: Surf) -> bool {
  return kindOf(s) == ${at('restroom')};
}

/// Which of its kind's looks the room has: its scheme, a restroom's.
fn lookOf(s: Surf) -> u32 {
  return extractBits(s.flags, ${String(LOOK_SHIFT)}u, ${String(LOOK_BITS)}u);
}

/// Whether the room is the metro's: a tunnel's or a station's.
fn isInMetro(s: Surf) -> bool {
  return kindOf(s) >= ${at('pit')};
}

/// Whether the point is down by a track: anywhere in a tunnel, and under the
/// platforms of a station.
fn isByTrack(s: Surf) -> bool {
  let kind = kindOf(s);
  return kind == ${at('tunnel')} || (kind == ${at('pit')} && s.p.y < -0.004);
}
`;
