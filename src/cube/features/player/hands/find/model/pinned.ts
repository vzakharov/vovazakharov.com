import {
  blended,
  minus,
  type Quad,
  type Room,
  type ThingAt,
  times,
  unit,
  UP,
  type Vec3,
  type WhichHand,
} from '@/cube/entities/world';

import { type Acting, outOf, rise, type View } from '../../../body';
import {
  fromEye,
  palmFor,
  pinchingHand,
  RAISED_ELBOW,
  SHOULDER,
  thingBetween,
} from '../../hold';
import { mirrored, POCKET } from './hold';
import { edgeOf, tackOf } from './sheet';

type Pinning = Acting<'pinning'>['act'];

/** Seconds the right hand takes from the sheet's edge to its pin, and back. */
const PRESS_TIME = 0.25;

/** How far from the sheet's edge to its pin the right hand is, 0 to 1. */
function pressed({ stage, actFor: t, isDone }: Pinning): number {
  if (stage === 'touching') return rise(t, 0, PRESS_TIME);
  if (stage !== 'withdrawing') return 0;
  return isDone ? 1 : 1 - rise(t, 0, PRESS_TIME);
}

/**
 * Both hands of a body that sees by `view` at `scale` as it pins up the sheet
 * it had `before` its eyes, and that sheet: they put it to the wall, the right
 * pins it there, and they come away without it once it `isDone`, or with it.
 */
export function pinningHands(
  before: ThingAt,
  act: Pinning,
  view: View,
  scale: number,
  room: Room,
): { quads: Quad[]; seen: ThingAt } {
  const { to: centred, faceward, isDone } = act;
  const from = fromEye(view, scale);
  const out = outOf(act);
  const onWall: ThingAt = { centred, lengthwise: UP, faceward };
  const carried = thingBetween(before, onWall, out);
  const handAt = (side: WhichHand): Quad[] => {
    const own = (at: Vec3): Vec3 => from(side === 'right' ? at : mirrored(at));
    const edge = edgeOf(carried, side, 0, scale);
    const hold =
      side === 'right'
        ? blended(edge, tackOf(carried, scale), pressed(act))
        : edge;
    const at = isDone ? blended(own(POCKET), hold, out) : hold;
    const arm = blended(own(RAISED_ELBOW), own(SHOULDER), out);
    const palm = palmFor(unit(minus(at, arm)), times(view.ahead, -1), side);
    return pinchingHand({ at, arm, palm, side }, 1, scale, room);
  };
  return {
    quads: [...handAt('right'), ...handAt('left')],
    seen: isDone ? onWall : carried,
  };
}
