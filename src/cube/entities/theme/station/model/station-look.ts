import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Column } from '@/cube/shared/lib/column';
import { METRE } from '@/cube/shared/lib/room-shape';

import { MOST_LOOKS } from '../../kit';

/**
 * The colours a station is done in, as a screen shows them: what its walls are
 * mostly, what is dark about it and what is bright. Each three goes together,
 * as those of a station that was, or that could well have been.
 */
export const STATION_DYES = [
  // Cream over oxblood, lined in brass.
  [0xbc_b3_9b, 0x6f_27_24, 0xc4_a2_50],
  // Teal.
  [0x7c_aa_a2, 0x1d_4b_4d, 0xc8_bc_95],
  // White over cobalt, lined in yellow.
  [0xcb_cd_c8, 0x1d_35_7c, 0xcb_ad_30],
  // Terracotta.
  [0xbf_89_65, 0x7c_3f_27, 0xc4_bc_a6],
  // Night blue, lined in gold.
  [0x3f_4b_73, 0x1d_1f_30, 0xcb_b3_69],
  // Mustard over brown.
  [0xbc_97_3f, 0x4b_30_1d, 0xc8_c2_ad],
  // Mint over plum.
  [0xa6_c4_ad, 0x59_24_45, 0xcb_c8_bc],
  // Dusty rose.
  [0xbc_8e_86, 0x55_21_2c, 0xbc_b8_ad],
] as const;

/** The columns a station may have: a pier, a post, one that opens out under the ceiling, and a cast iron one. */
const COLUMNS = [
  { halfWide: 0.25 * METRE, quarterFaces: 0, flares: 0 },
  { halfWide: 0.25 * METRE, quarterFaces: 3, flares: 0 },
  { halfWide: 0.19 * METRE, quarterFaces: 3, flares: 0.5 * METRE },
  { halfWide: 0.14 * METRE, quarterFaces: 0, flares: 0 },
] as const satisfies readonly Column[];

/** What a station's look is put together of, and how many of each there are to pick from. */
export const LOOK_PARTS = [
  ['dyes', STATION_DYES.length],
  ['pattern', 6],
  ['dado', 3],
  ['frieze', 4],
  ['paving', 4],
  ['soffit', 3],
  ['lamp', 5],
  ['light', 3],
  ['column', COLUMNS.length],
] as const;

/** How many looks that makes: a look is a number under it, which says every part. */
export const ALL_LOOKS = LOOK_PARTS.reduce((all, [, count]) => all * count, 1);
if (ALL_LOOKS > MOST_LOOKS)
  throw new RangeError('More looks than a room can tell');

const Stations = roll.struct({
  station: roll.struct({ look: roll.pick(ALL_LOOKS) }),
});

/** The look of a station, by the station's own word. */
export const stationLook = (seed: number): number =>
  rollWith(Stations, pathHash(String(seed))).station.look;

/** Which of a part's kinds `look` has. */
function partOf(look: number, part: (typeof LOOK_PARTS)[number][0]): number {
  let rest = look;
  for (const [name, count] of LOOK_PARTS) {
    if (name === part) return rest % count;
    rest = Math.floor(rest / count);
  }
  throw new RangeError(`No look has a ${part}`);
}

export const stationColumn = (look: number): Column =>
  COLUMNS[partOf(look, 'column')] ?? COLUMNS[0];

/** The colours of a look, as `STATION_DYES` has them. */
export const stationDyes = (look: number): (typeof STATION_DYES)[number] =>
  STATION_DYES[partOf(look, 'dyes')] ?? STATION_DYES[0];
