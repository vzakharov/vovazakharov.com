/** What a train runs into: told for any two moments, so that no frame is short enough, or long enough, for it to go by a body. */
import { lerp } from '@/scene/shared/lib/ease';

import type { AtEpoch } from '@/cube/shared/lib/clock';

import {
  crossingAt,
  type Headed,
  LONGEST_TRAIN,
  type SideDice,
  type Spot,
  squaredBetween,
  trainsAt,
} from '../../line';
import { carriagesAt, COACH, inCarriage } from './carriage';
import { TRAINS } from './kinds';
import type { Service } from './service';

/** A body going from one place to another, as far as a train minds it. */
export type InTheWay = {
  way: readonly [from: Spot, to: Spot];
  /** How near its middle a train need come to hit it, in rooms. */
  hitFrom: number;
};

/** A train that ran into something, and where that was. */
export type Strike = Headed &
  AtEpoch & {
    /** Which of its line's two trains it was. */
    nth: 0 | 1;
    at: Spot;
  };

/** How far a train may go between two looks at what is under it, in rooms: less than a carriage is long. */
const LOOKED_EVERY = 1;
/** Slower than this a train only nudges whoever is in its way. In rooms a second. */
const HURTS_FROM = 0.15;

/** The first time a train of `service` runs into a body that goes its way from one moment to another; null for never. */
export function strikeBy(
  service: Service,
  sideOf: SideDice,
  { way: [from, to], hitFrom }: InTheWay,
  [since, until]: readonly [fromMs: number, toMs: number],
): Strike | null {
  const { speed: fastest } = TRAINS[service.look.kind];
  const looks = Math.ceil(((until - since) / 1000) * (fastest / LOOKED_EVERY));
  const reach = LONGEST_TRAIN / 2 + COACH.long + hitFrom;
  for (let look = 1; look <= looks; look += 1) {
    const share = look / looks;
    const epochMs = lerp(since, until, share);
    const at: Spot = [lerp(from[0], to[0], share), lerp(from[1], to[1], share)];
    const trains = trainsAt(service, sideOf, epochMs);
    for (const nth of [0, 1] as const) {
      const train = trains[nth];
      const { speed, heading, along } = train;
      if (speed < HURTS_FROM) continue;
      const middle = crossingAt(service.line, along).at;
      if (squaredBetween(middle, at) > reach * reach) continue;
      const isHit = carriagesAt(service, train).some((carriage) => {
        const [ahead, off] = inCarriage(carriage, at);
        return (
          Math.abs(ahead) < COACH.long / 2 + hitFrom &&
          Math.abs(off) < COACH.half + hitFrom
        );
      });
      if (isHit) return { epochMs, nth, speed, heading, at };
    }
  }
  return null;
}
