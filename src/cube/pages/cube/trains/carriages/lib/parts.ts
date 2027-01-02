/** What carriages of every kind have: wheels, a floor, something to hold on to, somebody driving. */
import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { COACH, times, type Vec3 } from '@/cube/entities/world';
import {
  DUMMY,
  figureAt,
  GROWN,
  type UpperBody,
} from '@/cube/features/happenings';

import { END_AT, FLOOR_AT, LEFT_RIGHT, NOSE_AT, SIDE_AT, SKIRT } from './frame';
import {
  type Coat,
  crate,
  discPlates,
  flatPlate,
  inner,
  outer,
  type Plate,
  tube,
} from './plates';

const DARK = outer('metal', 0x2e_2d_2c);
const TYRE = outer('metal', 0x8e_8c_8a);

/** What it stands on: half its frame as far as `end`, its boxes, and one of its bogies. */
export function underneath(end = END_AT - 0.1): Plate[] {
  const bogie = COACH.bogie * ROOM_METRES;
  const rail = -0.775;
  return [
    ...crate(
      DARK,
      [0, SKIRT - 0.02, 0.12 - SIDE_AT],
      [end, FLOOR_AT - 0.06, SIDE_AT - 0.12],
    ),
    ...crate(DARK, [0, -0.7, -1.1], [1.2, SKIRT, 1.1]),
    ...crate(DARK, [1.45, -0.55, -0.9], [2, SKIRT, -0.2]),
    ...crate(DARK, [bogie - 1.2, -0.52, -1.02], [bogie + 1.2, -0.36, 1.02]),
    ...[-0.8, 0.8].flatMap((along) =>
      LEFT_RIGHT.flatMap((side) => {
        const hub: Vec3 = [bogie + along, rail + 0.37, side * 0.72];
        const out = (by: number): Vec3 => [hub[0], hub[1], side * (0.72 + by)];
        const way: Vec3 = [0, 0, side];
        return [
          ...tube(TYRE, [hub, out(0.12)], 0.37, 18),
          ...discPlates(TYRE, out(0.12), way, 0.37, 0.13, 18),
          ...discPlates(DARK, out(0.12), way, 0.13),
          ...discPlates(TYRE, hub, [0, 0, -side], 0.39, 0, 18),
          ...tube(DARK, [out(0.12), out(0.26)], 0.12),
          ...discPlates(DARK, out(0.26), way, 0.12),
        ];
      }),
    ),
  ];
}

/** Its floor and the edge of it in its doorways, from its middle to `end`. */
export const floorLaid = (coat: Coat, end: number): Plate[] => [
  flatPlate(
    coat,
    [
      [0, FLOOR_AT, -SIDE_AT + 0.02],
      [end, FLOOR_AT, -SIDE_AT + 0.02],
      [end, FLOOR_AT, SIDE_AT - 0.02],
      [0, FLOOR_AT, SIDE_AT - 0.02],
    ],
    [0, 1, 0],
  ),
];

/** An upright to hold on to. */
export const pole = (coat: Coat, x: number, z: number, top: number): Plate[] =>
  tube(
    coat,
    [
      [x, FLOOR_AT, z],
      [x, top, z],
    ],
    0.017,
  );

/** A seated figure's legs: its thighs level, its shins down. */
const SEATED = { thigh: Math.PI / 2, shinBack: Math.PI / 2 };

/** A place told in rooms, in metres. */
const metresOf = (place: Vec3): Vec3 => times(place, ROOM_METRES);

/** Who drives, standing at `feet` or sitting over them on a seat `seated` high, in metres. */
export const driver = (
  feet: Vec3,
  yaw: number,
  stance: UpperBody,
  seated?: number,
): Plate[] =>
  figureAt(
    { n: 0, x: 0n, y: 0n },
    times(feet, 1 / ROOM_METRES),
    yaw,
    GROWN,
    seated === undefined
      ? stance
      : {
          ...stance,
          legs: [SEATED, SEATED],
          lift: (seated + 0.09) / (GROWN * ROOM_METRES) - 0.24,
        },
    DUMMY,
  ).map(({ corners, normal, surface, paint = 0 }) => {
    const [a, b, c, d] = corners;
    return flatPlate(
      inner(surface, paint, 'driver'),
      [metresOf(a), metresOf(b), metresOf(c), metresOf(d)],
      normal,
    );
  });

/** What a train's signs are lettered with, and from where down to where of their one picture it is. */
export const SIGN_ROWS = {
  destination: [0, 0.75],
  driver: [0.75, 1],
} as const;

/** What a sign is lettered on, `wide` by `high` about the point `up` of the nose's plane, `out` metres ahead of it. */
export function signBoard(
  out: number,
  [wide, low, high]: readonly [number, number, number],
  right = 0,
  lettered: keyof typeof SIGN_ROWS = 'destination',
): Plate {
  const [head, foot] = SIGN_ROWS[lettered];
  const x = NOSE_AT + out;
  const [from, to] = [right - wide / 2, right + wide / 2];
  // Seen from ahead of it, its left is the carriage's right.
  const face = flatPlate(
    outer('held', 0, 'sign'),
    [
      [x, low, to],
      [x, low, from],
      [x, high, from],
      [x, high, to],
    ],
    [1, 0, 0],
  );
  return {
    ...face,
    printed: [
      [0, foot],
      [1, foot],
      [1, head],
      [0, head],
    ],
  };
}

/** A round headlamp: how far up its nose, how far to the right of its middle, and how wide. */
export type Eye = readonly [up: number, right: number, radius: number];

/** The faces a kind may have, by its headlamps. */
export type Faces = readonly [readonly Eye[], ...Array<readonly Eye[]>];

/** A headlamp in a housing `proud` of its nose. */
export function headlamp(
  housing: Coat,
  light: Coat,
  [up, right, radius]: Eye,
  proud = 0.05,
): Plate[] {
  const at = (ahead: number): Vec3 => [NOSE_AT + ahead, up, right];
  const whole = radius + 0.035;
  const ahead: Vec3 = [1, 0, 0];
  return [
    ...tube(housing, [at(-0.01), at(proud)], whole, 20),
    ...discPlates(housing, at(proud), ahead, whole, radius, 20),
    ...tube(housing, [at(proud - 0.03), at(proud)], radius, 20, true),
    ...discPlates(light, at(proud - 0.025), ahead, radius, 0, 20),
  ];
}

/** Where a row of lamps hangs as far as `end`: one every `pitch`, the first half of that from a carriage's middle. */
export const lampsTo = (pitch: number, end: number): number[] =>
  Array.from(
    { length: Math.floor(end / pitch + 0.5) },
    (_, nth) => (nth + 0.5) * pitch,
  );
