import type { Ranged } from '@/kernel/shared/typings';

import type { Setting } from '@/cube/entities/world';

import { FIRST_SLANT, SLANT_LONG, WALKWAY } from '../../place';

/** How far from where a wall ends a thing keeps, clear of the pillar in a corner. */
const END = 0.045;

/** Something at a wall of the room, by its number as `againstWall` has it. */
export type AtWall = { wall: number };

/** Where along a wall things may stand, in room sides from its left end as one facing it sees it. */
export type Stretch = AtWall &
  Ranged & {
    /** Whether its left end is in a corner of the room, and its right one. */
    isCorner: readonly [left: boolean, right: boolean];
    /** Whether boards hang on the middle of the wall. */
    hasBoards: boolean;
  };

/** Whether a slanted wall runs across a corner of `setting`'s room, so that things may stand aslant in it. */
export const isSlanted = ({ cuts }: Setting): boolean => cuts.includes(true);

/** What of the closed wall on `side` things may stand against: null for an open side and a wall not there. */
function stretchOn(
  { halves: [lefts, rights] }: Setting,
  side: number,
): Stretch | null {
  const [left, right] = [lefts[side] === true, rights[side] === true];
  if (!left && !right) return null;
  const isCorner = [
    left && rights[(side + 3) % 4] === true,
    right && lefts[(side + 1) % 4] === true,
  ] as const;
  const margin = (which: 0 | 1) => (isCorner[which] ? END : WALKWAY);
  return {
    wall: side,
    from: left ? margin(0) : 0.5 + END,
    to: right ? 1 - margin(1) : 0.5 - END,
    isCorner,
    hasBoards: left && right,
  };
}

/** Everything of the walls of `setting`'s room that things may stand against, the slanted ones last. */
export const stretchesIn = (setting: Setting): Stretch[] => [
  ...setting.closed.flatMap((_, side) => stretchOn(setting, side) ?? []),
  ...setting.cuts.flatMap((isCut, corner) =>
    isCut
      ? {
          wall: FIRST_SLANT + corner,
          from: END,
          to: SLANT_LONG - END,
          isCorner: [false, false] as const,
          hasBoards: false,
        }
      : [],
  ),
];
