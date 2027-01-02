/** A carriage as a body finds it: its walls, its doors and what stands in it, in its own frame. */
import type { CoachName } from '@/cube/shared/backend-protocol';
import { METRE } from '@/cube/shared/lib/room-shape';

import {
  besideAt,
  doorsOpen,
  type SideDice,
  type Spot,
  type TrainAt,
  trainsAt,
} from '../../line';
import {
  type CarriageAt,
  carriagesAt,
  COACH,
  type Service,
  TRAINS,
  type WithDoors,
} from '../../train';

/** A line nobody gets across, from and to: ahead of a carriage's middle, and to the right of it. */
export type Barrier = readonly [from: Spot, to: Spot];

/** How far doors are open on either side, from 0 to 1. */
export type WithAjar = { ajar: readonly [left: number, right: number] };

/** A carriage at an instant, as a body finds it. */
export type Coach = CarriageAt &
  WithAjar &
  WithDoors & {
    of: CoachName;
    /** What stands in it, in everyone's way. */
    fittings: readonly Barrier[];
  };

/** How far the doors of a train are open, left and right of the way its line goes: only where its platform is. */
export function doorsAjar(
  { table }: Service,
  train: TrainAt,
): WithAjar['ajar'] {
  const open = doorsOpen(train);
  return besideAt(table, train, train.along) === 1 ? [0, open] : [open, 0];
}

/** The carriages of one of a line's two trains, where it is `train`, with what `fittingsOf` says stands in each. */
export function coachesOf(
  service: Service,
  nth: 0 | 1,
  train: TrainAt,
  fittingsOf: (carriage: number) => readonly Barrier[],
): Coach[] {
  const ajar = doorsAjar(service, train);
  const { doorWide } = TRAINS[service.look.kind];
  return carriagesAt(service, train).map((at, carriage) => ({
    ...at,
    of: { line: service.line.number, train: nth, carriage },
    ajar,
    doorWide,
    fittings: fittingsOf(carriage),
  }));
}

/** Where that carriage of `service`'s line is at an instant; null where its train has none such. */
export function carriageOf(
  service: Service,
  sideOf: SideDice,
  { train, carriage }: CoachName,
  epochMs: number,
): CarriageAt | null {
  const trains = trainsAt(service, sideOf, epochMs);
  return carriagesAt(service, trains[train])[carriage] ?? null;
}

/** Whether somebody may get on or off: its doors are open some way on either side. */
export const isOpen = ({ ajar }: WithAjar): boolean =>
  ajar.some((share) => share > 0);

const LONG = COACH.long / 2;
const WIDE = COACH.half;
const DOOR = COACH.doorway;

/** How far out of a doorway one may still step: over the gap, and some way onto the platform. */
const SILL = 0.6 * METRE;

/** A carriage's sides, as far as its doors leave them shut, and its ends: no line of them longer than half of it. */
export const wallsOf = ({ ajar, doorWide }: Coach): Barrier[] => [
  ...ajar.flatMap((share, nth): Barrier[] => {
    const off = nth === 0 ? -WIDE : WIDE;
    const open = (share * doorWide) / 2;
    return [
      [
        [-LONG, off],
        [-DOOR - open, off],
      ],
      [
        [-DOOR + open, off],
        [0, off],
      ],
      [
        [0, off],
        [DOOR - open, off],
      ],
      [
        [DOOR + open, off],
        [LONG, off],
      ],
    ];
  }),
  ...[-LONG, LONG].map(
    (end): Barrier => [
      [end, -WIDE],
      [end, WIDE],
    ],
  ),
];

/** An oblong from one corner to the other, which is ahead of it and to its right: clockwise as seen from above. */
const oblong = ([a, b]: Spot, [c, d]: Spot): readonly Spot[] => [
  [a, b],
  [c, b],
  [c, d],
  [a, d],
];

/** What is in the way round an oblong, told by two corners of it across from each other. */
export const barriersRound = (from: Spot, to: Spot): Barrier[] =>
  oblong(from, to).map((corner, nth, all) => [
    corner,
    all[(nth + 1) % all.length] ?? corner,
  ]);

/** What there is to stand on in a carriage and in its open doorways, each shape's corners clockwise as seen from above. */
export const coachFloors = ({
  ajar,
  doorWide,
}: Coach): Array<readonly Spot[]> => [
  oblong([-LONG, -WIDE], [LONG, WIDE]),
  ...ajar.flatMap((share, nth) => {
    if (share === 0) return [];
    const [near, far] = nth === 0 ? [-WIDE - SILL, -WIDE] : [WIDE, WIDE + SILL];
    return [-DOOR, DOOR].map((door) =>
      oblong([door - doorWide / 2, near], [door + doorWide / 2, far]),
    );
  }),
];

/** Whether a place in a carriage's own frame is between its walls. */
export const isInCoach = ([ahead, right]: Spot): boolean =>
  Math.abs(ahead) < LONG && Math.abs(right) < WIDE;
