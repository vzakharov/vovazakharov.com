import {
  type InRoom,
  SHEET_SIZE,
  type Vec3,
  type WallMounted,
} from '@/cube/entities/world';

/** A pixel of a drawing on its paper, in room sides: every one of them is told in 1600 to the height of its sheet. */
export const PAPER_PIXEL = SHEET_SIZE.long / 1600;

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
