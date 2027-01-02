import {
  type PacedRoom,
  type Pose,
  type Room,
  roomKey,
} from '@/cube/entities/world';
import {
  type OfCreature,
  strayedTo,
  type Strolled,
} from '@/cube/features/creatures';
import { arrivedInStall, pinSpotIn } from '@/cube/features/decor';
import { EYE_HEIGHT, plantedSetting } from '@/cube/features/player';

import { standAside } from './stand-aside';

/** A creature somebody has come to see, and the restroom its drawing hangs in. */
export type Sought = OfCreature & PacedRoom;

/** Where one stands in the restroom `room`, before the place there for a drawing. */
export function beforeDrawing(room: Room): Pose {
  const spot = pinSpotIn(plantedSetting(room));
  if (spot === null) throw new Error(`No restroom at ${roomKey(room)}`);
  return arrivedInStall(room, spot);
}

/** How far ahead of a creature one is sent, in seconds: to where it is about to be, never to where it is just leaving. */
const AHEAD = 4;

/**
 * Where one stands to see the creature `sought`, told at one instant after
 * another: in the room it has gone to, out of its way, and while it is by its
 * drawing before that. The same pose for as long as it is in one room.
 */
export function seeing(
  { creature, ...home }: Sought,
  strolled: Strolled,
): (epochMs: number) => Pose {
  let stood: { where: string; pose: Pose } | null = null;
  return (epochMs) => {
    const at = { epochMs: epochMs + 1000 * AHEAD };
    const stay = strayedTo(creature, home, at, strolled);
    const where = stay === null ? 'home' : roomKey(stay.room);
    if (stood?.where !== where) {
      const pose =
        stay === null
          ? beforeDrawing(home.room)
          : {
              ...standAside(plantedSetting(stay.room), stay),
              eyeAbove: EYE_HEIGHT,
              scale: 1,
            };
      stood = { where, pose };
    }
    return stood.pose;
  };
}

/**
 * Has a walk that `seeks` a creature keep up with it for as long as nothing of
 * the walk is seen, which may take longer than the creature stays in a room.
 * One that seeks nobody goes as it does.
 */
export function keepingUp(seeks: Sought | undefined, strolled: Strolled) {
  const from = seeks && seeing(seeks, strolled);
  let stood: Pose | null = null;
  let isSeen = false;
  return {
    /** Where a walk at `pose` is to go on from at an instant. */
    from: (pose: Pose, epochMs: number): Pose => {
      if (isSeen || from === undefined) return pose;
      const next = from(epochMs);
      if (next === stood) return pose;
      stood = next;
      return next;
    },
    /** The walk is seen from now on, and goes its own way. */
    seen: (): void => {
      isSeen = true;
    },
  };
}
