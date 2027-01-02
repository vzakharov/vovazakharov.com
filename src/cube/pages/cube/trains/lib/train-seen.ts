/** A train as an eye has it at an instant. Places are in rooms of the eye's frame, what is told of a carriage in metres of its own. */
import { METRE, ROOM_METRES } from '@/cube/shared/lib/room-shape';
import {
  besideAt,
  type CarriageAt,
  carriagesAt,
  COACH,
  doorsOpen,
  type Service,
  type Spot,
  type TrainAt,
  type TrainLook,
  TRAINS,
  type Vec3,
} from '@/cube/entities/world';

import { END_AT, type Fitted, NOSE_AT } from '../../carriages';
import type { Shining } from '../../lens';
import { straightAhead } from './sightline';

/** The platform beside a train: from where to where it is along the line, and the light of its station's lamps. */
export type PlatformLit = { along: readonly [number, number]; shade: Vec3 };

/** Half a carriage, from its middle on the way it is turned. */
export type HalfSeen = {
  hasCab: boolean;
  /** 1 where it leads its train, -1 where it is the last of it, 0 between. */
  leads: 1 | -1 | 0;
  /** Where the carriage's middle is, and the way the half goes from there. */
  coachAt: Vec3;
  toward: Spot;
  /** How far its doors are open, left and right of that way, from 0 to 1. */
  ajar: readonly [left: number, right: number];
  /** How far behind the middle the carriage's lamps go. */
  lampsBehind: number;
  /** From where to where the platform beside it is, ahead of its middle. */
  platform: readonly [from: number, to: number] | null;
};

/** One train, its halves and what shines. */
export type TrainSeen = Shining & {
  livery: TrainLook;
  coach: Fitted;
  /** What it is signed for. */
  signed: string;
  halves: readonly HalfSeen[];
  /** Half of how wide its doorways are. */
  doorHalf: number;
  /** The light of the station it is at; null by none. */
  station: Vec3 | null;
};

/** The trains near an eye, the nearest first. */
export type WithTrains = { trains: readonly TrainSeen[] };

/** How far its headlamps reach down a straight tunnel, in rooms. */
const BEAM_REACH = 40;

/** How strong headlamps are, as `near-lights.wgsl` has it. */
const BEAM_STRENGTH = 2500;

const otherWay = ([east, south]: Spot): Spot => [-east, -south];

/** `train` of `service`, for an eye whose frame begins at `from`. */
export function trainSeen(
  service: Service,
  train: TrainAt,
  coach: Fitted,
  platform: PlatformLit | null,
  from: Spot,
): TrainSeen {
  const { line, look: livery, signs, table } = service;
  const carriages = carriagesAt(service, train);
  const last = carriages.length - 1;
  const open = doorsOpen(train);
  const isRight = besideAt(table, train, train.along) === 1;
  const ajar = [isRight ? 0 : open, isRight ? open : 0] as const;
  const placeOf = ({ at }: CarriageAt): Vec3 => [
    at[0] - from[0],
    0,
    at[1] - from[1],
  ];
  const reachOf = (hasCab: boolean): number =>
    hasCab ? coach.lampRow[3] : END_AT;
  const halves = carriages.flatMap((carriage, nth): HalfSeen[] => {
    const coachAt = placeOf(carriage);
    const { way: toward } = carriage;
    const [hasBack, hasFront] = [nth === 0, nth === last];
    const beside = platform?.along.map(
      (along) => (along - carriage.along) * ROOM_METRES,
    );
    const [start = 0, stop = 0] = beside ?? [];
    return [
      {
        hasCab: hasFront,
        leads: hasFront ? train.heading : 0,
        coachAt,
        toward,
        ajar,
        lampsBehind: reachOf(hasBack),
        platform: beside ? [start, stop] : null,
      },
      {
        hasCab: hasBack,
        leads: hasBack ? (train.heading === 1 ? -1 : 1) : 0,
        coachAt,
        toward: otherWay(toward),
        ajar: [ajar[1], ajar[0]],
        lampsBehind: reachOf(hasFront),
        platform: beside ? [-stop, -start] : null,
      },
    ];
  });
  const isOnward = train.heading === 1;
  const leading = carriages[isOnward ? last : 0];
  if (leading === undefined) throw new Error('A train with no carriages');
  const way = isOnward ? leading.way : otherWay(leading.way);
  const { at: high, shade } = coach.headlamps;
  const nose = NOSE_AT * METRE;
  const at: Spot = [
    leading.at[0] + way[0] * nose,
    leading.at[1] + way[1] * nose,
  ];
  const up = high.reduce((sum, [one]) => sum + one, 0) / high.length;
  const along = leading.along + train.heading * nose;
  const doorHalf = (TRAINS[livery.kind].doorWide / 2) * ROOM_METRES;
  const { spans, band } = coach.lights;
  return {
    livery,
    coach,
    signed: signs[isOnward ? 1 : 0],
    halves,
    doorHalf,
    station: platform?.shade ?? null,
    light: {
      shed: coach.lampGlow,
      spans,
      band,
      ajar,
      measures: [
        COACH.half * ROOM_METRES,
        coach.lampRow[1],
        COACH.doorway * ROOM_METRES,
        doorHalf,
      ],
      beam: {
        from: [at[0] - from[0], up * METRE, at[1] - from[1]],
        along: [way[0], 0, way[1]],
        reach:
          ROOM_METRES *
          straightAhead(
            { line, along, toward: train.heading, by: at },
            way,
            BEAM_REACH,
          ),
        shade,
        strength: BEAM_STRENGTH,
      },
      coaches: carriages.map(({ at: [x, y], way: [east, south] }) => [
        x - from[0],
        y - from[1],
        east,
        south,
      ]),
    },
  };
}
