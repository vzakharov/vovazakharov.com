/** The papers labels are printed on, from cream to a faded green. */
export const STOCKS = [
  0xe8_d6_a4, 0xf0_e6_c8, 0xe2_cb_94, 0xeb_dc_cc, 0xd6_dd_cc, 0xec_d3_b0,
] as const;

/** Inks dark enough for paper and the bright ones to stand out on. */
export const DEEP_INKS = [
  0xb0_22_18, 0x18_36_60, 0x1e_52_38, 0x4a_28_16, 0x24_22_20, 0x8a_14_2a,
  0x14_5a_60, 0x56_24_50, 0x2c_48_a0, 0xa8_40_10,
] as const;

/** Inks light enough for the deep ones to stand out on. */
export const BRIGHT_INKS = [
  0xf2_b2_20, 0xea_7c_24, 0x7c_b8_c8, 0xe8_9c_94, 0xb4_ba_38, 0xf0_cc_58,
] as const;

/** What a label has to print with, `other` being a second deep ink. */
type Pots = Record<'paper' | 'deep' | 'other' | 'bright', number>;

/**
 * What each part of a label is printed in: the `ground` all else is on, and
 * what is printed large across it, `under`; the emblem's `figure`, its second
 * ink or `accent`, and the `detail` marked on it.
 */
export type Inks = Record<
  'ground' | 'under' | 'figure' | 'accent' | 'detail',
  number
>;

/**
 * The ways a label's few inks are put to use. In each, the figure stands out
 * on ground and under alike, and the detail on the figure.
 */
export const SCHEMES: ReadonlyArray<(pots: Pots) => Inks> = [
  ({ paper, deep, other, bright }) => ({
    ground: deep,
    under: other,
    figure: paper,
    accent: bright,
    detail: deep,
  }),
  ({ paper, deep, other, bright }) => ({
    ground: bright,
    under: paper,
    figure: deep,
    accent: other,
    detail: paper,
  }),
  ({ paper, deep, other, bright }) => ({
    ground: paper,
    under: bright,
    figure: deep,
    accent: other,
    detail: paper,
  }),
  ({ paper, deep, other, bright }) => ({
    ground: deep,
    under: other,
    figure: bright,
    accent: paper,
    detail: deep,
  }),
];
