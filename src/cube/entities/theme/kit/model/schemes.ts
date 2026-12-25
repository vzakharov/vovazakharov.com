import { pathHash, roll, rollWith } from '@/dice/shared/roll';

/** What a restroom's basins may be let into. */
export type Counter = 'dark' | 'speckled' | 'steel';

/** The colours of a restroom, as a screen shows them. */
export type RestroomScheme = {
  /** The stalls' boards, and their doors a shade lighter. */
  stalls: readonly [board: number, door: number];
  /** The tiles of the walls, of the band and skirting round them, and of the floor. */
  tiles: readonly [wall: number, band: number, floor: number];
  counter: Counter;
};

/**
 * The schemes a restroom comes in, each put together whole, so that no two
 * colours meet that do not go together, and each muted, as what an institution
 * buys by the pallet.
 */
export const RESTROOM_SCHEMES: readonly [RestroomScheme, ...RestroomScheme[]] =
  [
    // Cream over oxblood.
    {
      stalls: [0xc4_b6_90, 0xe0_d6_b8],
      tiles: [0xcc_cd_c6, 0x5e_2a_24, 0x8c_7c_68],
      counter: 'dark',
    },
    // Mint.
    {
      stalls: [0x7c_a8_90, 0xb0_ce_bc],
      tiles: [0xcb_cd_c6, 0x2c_4e_42, 0x7e_86_80],
      counter: 'speckled',
    },
    // Pale blue over navy.
    {
      stalls: [0x7e_9c_b6, 0xae_c4_d6],
      tiles: [0xc8_cd_ce, 0x28_3a_5e, 0x76_80_88],
      counter: 'dark',
    },
    // Beige.
    {
      stalls: [0xa8_90_6c, 0xcc_ba_98],
      tiles: [0xcc_c4_ae, 0x5e_46_30, 0x86_72_5c],
      counter: 'speckled',
    },
    // Terracotta.
    {
      stalls: [0x90_64_54, 0xbc_98_86],
      tiles: [0xcc_c4_b0, 0x74_42_34, 0x8a_72_62],
      counter: 'speckled',
    },
    // Mustard over near black.
    {
      stalls: [0x94_80_44, 0xba_a8_72],
      tiles: [0xcc_cc_c2, 0x36_33_2c, 0x7c_78_6c],
      counter: 'dark',
    },
    // Grey steel, black and white.
    {
      stalls: [0x76_80_84, 0xa8_b0_b2],
      tiles: [0xcb_cd_cd, 0x20_22_24, 0x74_78_78],
      counter: 'steel',
    },
    // Dark green among pale green tiles.
    {
      stalls: [0x2a_4c_3c, 0x5e_84_6c],
      tiles: [0xac_ca_b6, 0x1e_3e_2e, 0x80_7c_6e],
      counter: 'dark',
    },
    // Brick among pale pink tiles.
    {
      stalls: [0x78_50_4c, 0xac_88_80],
      tiles: [0xd6_ba_ae, 0x6c_2e_30, 0x82_74_70],
      counter: 'speckled',
    },
    // Dusty rose among pale green tiles.
    {
      stalls: [0xa8_80_7c, 0xcc_ae_a8],
      tiles: [0xb4_cc_c0, 0x3c_60_56, 0x84_86_80],
      counter: 'steel',
    },
    // Petrol among cream tiles.
    {
      stalls: [0x2e_5a_66, 0x6a_96_9e],
      tiles: [0xcc_c4_ae, 0x1e_40_4a, 0x7c_7a_70],
      counter: 'steel',
    },
    // Cream among pale green tiles.
    {
      stalls: [0xc0_b4_92, 0xdc_d4_ba],
      tiles: [0xb0_cc_ba, 0x4a_5c_34, 0x7e_7c_70],
      counter: 'dark',
    },
    // Purple.
    {
      stalls: [0x5c_4a_68, 0x9a_88_a6],
      tiles: [0xcb_ca_cc, 0x3c_2e_4a, 0x78_74_7c],
      counter: 'dark',
    },
  ];

const Schemes = roll.struct({
  restroom: roll.struct({ scheme: roll.pick(RESTROOM_SCHEMES.length) }),
});

/** Which of `RESTROOM_SCHEMES` a restroom is in, by the `grain` of its room. */
export const schemeNumber = (grain: number): number =>
  rollWith(Schemes, pathHash(String(grain))).restroom.scheme;

/** The colours of a restroom, by the `grain` of its room. */
export const restroomScheme = (grain: number): RestroomScheme =>
  RESTROOM_SCHEMES[schemeNumber(grain)] ?? RESTROOM_SCHEMES[0];
