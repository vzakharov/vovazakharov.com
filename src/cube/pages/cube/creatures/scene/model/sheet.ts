import { JOTTED_ON } from '@/cube/shared/backend-protocol';
import {
  type InRoom,
  SHEET_SIZE,
  type Vec3,
  type WallMounted,
} from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';

/** What a unit the points of a drawing are counted in is on its paper, in room sides, and the middle of the sheet in them. */
export const PAPER_UNIT = SHEET_SIZE.long / JOTTED_ON.tall;
export const SHEET_MIDDLE = {
  right: JOTTED_ON.wide / 2,
  down: JOTTED_ON.tall / 2,
} as const;

/** What a pixel of a picture of it is there, for a figure measured off one, there being 1600 to the height of its sheet, and the middle of the sheet in them. */
export const PAPER_PIXEL = SHEET_SIZE.long / 1600;
export const PICTURE_MIDDLE = { right: 560, down: 800 } as const;

/** How far off the wall a line that has just left its paper is, in room sides. */
export const JUST_OFF = 0.002;

/** A point so far out of the wall a sheet hangs on, or whatever else is mounted there, so high, and so far to the right of whoever comes out of it. */
export const offSheet = (
  { at, facing }: WallMounted,
  [out, up, right]: Vec3,
): Vec3 => [
  at.u + facing.u * out - facing.v * right,
  up,
  at.v + facing.v * out + facing.u * right,
];

/** Where something on the floor is from the wall a sheet hangs on, as `offSheet` has it. */
export function fromSheet(
  { at, facing }: WallMounted,
  { u, v }: InRoom,
): readonly [out: number, right: number] {
  const [east, south] = [u - at.u, v - at.v];
  return [
    east * facing.u + south * facing.v,
    south * facing.u - east * facing.v,
  ];
}

/** How many seconds into its climb a creature has `line` of its drawing off the paper, that being one it does climb out of. */
export function lineLeaves({ leaves }: Creature, line: string): number {
  const at = leaves[line];
  if (at === undefined) throw new Error(`No line to climb out of: ${line}`);
  return at;
}
