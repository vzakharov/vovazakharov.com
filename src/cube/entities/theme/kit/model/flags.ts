import { NINE_ROOMS } from './around';

/** What a room tells the faces in it besides where its walls stand. */
export type RoomState = {
  /**
   * Whether the lamps of the room `east` and `south` rooms from it work, no
   * farther than one each way: its own at none, never past the floor's edge.
   */
  isLit: (east: number, south: number) => boolean;
  /** Which of its schemes it is in, a restroom; null for any other room. */
  scheme: number | null;
};

const RESTROOM_BIT = NINE_ROOMS.length;
const SCHEME_SHIFT = RESTROOM_BIT + 1;

/** `RoomState` as the shader reads it: a bit for each room's lamps, then the restroom's. */
export function roomFlags({ isLit, scheme }: RoomState): number {
  let flags =
    scheme === null ? 0 : (1 << RESTROOM_BIT) | (scheme << SCHEME_SHIFT);
  for (const [place, [east, south]] of NINE_ROOMS.entries()) {
    if (isLit(east, south)) flags |= 1 << place;
  }
  return flags;
}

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

/// Whether the room is a restroom.
fn inRestroom(s: Surf) -> bool {
  return extractBits(s.flags, ${String(RESTROOM_BIT)}u, 1u) == 1u;
}

/// Which of its schemes a restroom is in.
fn schemeOf(s: Surf) -> u32 {
  return extractBits(s.flags, ${String(SCHEME_SHIFT)}u, 4u);
}
`;
