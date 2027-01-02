import type { Stuff } from '@/cube/entities/world';

/** What a pen of `paint` leaves, as thick as the paper it was on. */
const penOf = (paint: number): Stuff => ({ surface: 'paper', paint });

/** What she is coloured in with: each pen as it came out on the sheet, and darker where one went over another. */
export const HER_INK = {
  skin: penOf(0xee_88_55),
  skinAgain: penOf(0xeb_80_49),
  hair: penOf(0xb0_c0_2e),
  hairOnSkin: penOf(0xad_85_29),
  hairOnPurple: penOf(0xad_36_2b),
  skinOnPurple: penOf(0x9c_35_50),
  purple: penOf(0xb9_4b_e9),
  purpleAgain: penOf(0xb0_3e_e5),
  cuff: penOf(0x49_ef_4b),
  cuffOnPurple: penOf(0x47_47_4a),
  shoe: penOf(0x36_ad_9d),
  tick: penOf(0x4a_8e_ec),
  tickLeft: penOf(0x3f_82_e4),
  lips: penOf(0xbd_3a_55),
  lipsAgain: penOf(0xad_27_49),
  pen: penOf(0x2a_0a_14),
  bare: penOf(0xf4_f1_e8),
  mouth: penOf(0x4a_0f_22),
} as const satisfies Record<string, Stuff>;
