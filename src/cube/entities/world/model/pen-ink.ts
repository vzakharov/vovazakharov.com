import type { Inked, PenKind } from '@/cube/shared/backend-protocol';

const BLUE = 0x1c_2f_8f;

/** The blue ballpoint anyone has had, which is each player's first pen. */
export const FIRST_PEN: Inked = { kind: 'ballpoint', ink: BLUE };

/** An ink, and how many of them there are to one that is there once. */
type Come = readonly [ink: number, many: number];

/** Inks there is one of each of. */
const each = (...inks: readonly number[]): Come[] =>
  inks.map((ink) => [ink, 1]);

/**
 * What pens of each kind come in. A pen taken and a line drawn have their own
 * ink written down, so a set may change under them.
 */
const SETS: Record<PenKind, readonly Come[]> = {
  // Blue and black; a red to mark with, a green, and somebody's violet.
  ballpoint: [
    [BLUE, 40],
    [0x1d_1d_24, 35],
    [0xb5_1f_2c, 15],
    [0x12_6b_3a, 8],
    [0x5f_2c_8c, 2],
  ],
  // The four of every office, and then what a bigger pack has beside them.
  marker: [
    [0x1a_1a_1e, 23],
    [0x12_44_b0, 23],
    [0xcc_19_20, 23],
    [0x0f_7f_3c, 23],
    [0xe8_64_0c, 2],
    [0x74_28_98, 2],
    [0xe0_35_8a, 2],
    [0x08_95_a0, 2],
  ],
  // Graphite, HB down to 6B and then a 2H, and a box of twelve.
  pencil: [
    [0x4b_4c_52, 8],
    [0x37_38_3d, 5],
    [0x23_24_28, 4],
    [0x6a_6c_73, 4],
    ...each(
      0xc6_28_2e,
      0xdd_6c_18,
      0xe0_a8_00,
      0x74_a0_2c,
      0x1f_7a_45,
      0x17_8d_94,
      0x3d_8f_cc,
      0x24_48_a0,
      0x62_3b_94,
      0xb4_30_80,
      0x78_46_2a,
      0x7e_1c_36,
    ),
  ],
  // A full box but for the white one, which leaves nothing on paper.
  crayon: each(
    0xd6_24_2b,
    0xf0_54_2a,
    0xf5_8c_1e,
    0xfb_ae_2c,
    0xf7_d0_00,
    0xc3_c9_1c,
    0x86_b9_33,
    0x2c_9a_47,
    0x14_5f_3a,
    0x12_96_93,
    0x5b_c0_c8,
    0x45_9f_e0,
    0x1f_57_b8,
    0x1d_2d_6b,
    0x66_3c_9c,
    0xa4_89_d0,
    0xb0_33_90,
    0xf0_7c_a8,
    0xde_34_6c,
    0xf3_a2_7c,
    0x7a_1e_2e,
    0x7b_49_29,
    0xb7_82_40,
    0x80_85_8c,
    0x26_26_2a,
  ),
  // Reds first, by how many wear them, the pinks and a nude; and one black.
  lipstick: [
    [0xb8_10_1e, 6],
    [0x8c_14_2a, 5],
    [0xe2_52_40, 4],
    [0x5c_10_22, 4],
    [0xc6_1c_6a, 3],
    [0x5a_20_4c, 3],
    [0xc9_5f_72, 3],
    [0x9a_4a_30, 3],
    [0xb4_74_5c, 3],
    [0x1e_14_18, 1],
  ],
};

/**
 * The ink of a pen of `kind`, `at` of the way, 0 to 1, through all there are of
 * it laid out by their inks.
 */
export function inkOf(kind: PenKind, at: number): number {
  const set = SETS[kind];
  let left = at * set.reduce((sum, [, many]) => sum + many, 0);
  for (const [ink, many] of set) {
    left -= many;
    if (left < 0) return ink;
  }
  throw new RangeError(`No ${kind} is ${String(at)} of the way through them`);
}
