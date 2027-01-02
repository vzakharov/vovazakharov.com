import {
  type Footing,
  groundAt,
  type InRoom,
  LEVEL_FLOOR,
  type Segment,
} from '@/cube/entities/world';

import {
  EYE_HEIGHT,
  type Player,
  standingAt,
  type Ways,
} from '../../body/index.test-only';
import { play } from './play';
import { ahead, allOpen, FRAME, type holed, room } from './play.test-kit';

/** How high a track's bed is off its floor's level. */
export const BED = -0.2;
/** Where the platforms of `PLATFORM` end over it. */
export const [EDGE, FAR_EDGE] = [0.5, 1];

const at = (u: number, v: number): InRoom => ({ u, v });
const line = (u: number): Segment => ({ a: at(u, 0), b: at(u, 1) });
export const strip = (from: number, to: number) => [
  at(from, 0),
  at(to, 0),
  at(to, 1),
  at(from, 1),
];

/** A room whose eastern half is a track's bed, a platform on either side of it. */
const PLATFORM: Footing = {
  ...LEVEL_FLOOR,
  raised: [strip(0, EDGE)],
  sunk: [strip(EDGE, FAR_EDGE)],
  edges: [line(EDGE), line(FAR_EDGE)],
  ledges: [line(EDGE), line(FAR_EDGE)],
};

export const ways: Ways = {
  ...allOpen,
  footingOf: (one) => (one.x === room.x ? PLATFORM : LEVEL_FLOOR),
};

/** A whole body standing in that room. */
export const standingOn = (u: number, yaw = 0): Player =>
  standingAt({
    ...room,
    u,
    v: 0.5,
    yaw,
    elevation: 0,
    scale: 1,
    eyeAbove: EYE_HEIGHT + groundAt(ways, { ...room, u, v: 0.5 }),
  });

/** Every frame of a walk ahead from `start`, as many as `until` lets there be. */
export function walked(
  start: Player,
  walls: Ways,
  until: (player: Player) => boolean,
  here: typeof holed | null = null,
  frames = 600,
): Player[] {
  const out = [start];
  let last = start;
  while (!until(last) && out.length < frames) {
    last = play(last, ahead, FRAME, walls, here);
    out.push(last);
  }
  return out;
}

/** How high the feet of a body on them are off its floor's level. */
export const feetOf = ({ pose }: Player): number =>
  pose.eyeAbove - EYE_HEIGHT * pose.scale;
