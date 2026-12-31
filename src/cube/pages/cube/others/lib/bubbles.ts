import { pick } from '@/kernel/shared/lib/collections';

import type { Reach } from '@/scene/shared/lib/plane';

import type { Pose, Stationed } from '@/cube/entities/world';
import type { Someone } from '@/cube/features/happenings';
import { plantedWalls } from '@/cube/features/player';
import { LAWS } from '@/cube/features/sound';
import { bubbleOf, type Talk } from '@/cube/features/talk';

import { reachOf } from './earshot';
import { bodyOn, type Track } from './visitors';

/** Whoever is drawn as `someone`, as their bubble hangs by them. */
export const talkerOf = (someone: Someone) => ({
  ...pick(someone, 'room', 'yaw', 'scale'),
  at: someone.feet,
});

/** A bubble somebody has up in their room: its middle, how far it reaches from there, and whose it is, by their badge. */
export type Bubble = Stationed & Reach & { badge: string };

/** The bubbles the bodies of `tracks` have up of `talks`, at `now` in milliseconds of the page's own clock. */
export function bubblesUp(
  tracks: ReadonlyMap<string, Track>,
  talks: ReadonlyMap<string, Talk>,
  now: number,
): Bubble[] {
  return [...talks].flatMap(([id, talk]) => {
    const track = tracks.get(id);
    if (track === undefined) return [];
    const { badge } = track;
    const talker = talkerOf(bodyOn(track, now));
    const bubble = bubbleOf(talk, now / 1000, talker);
    return badge === undefined || bubble === null
      ? []
      : [{ ...bubble, ...pick(talker, 'room'), badge }];
  });
}

/** How far off a small bubble's middle an eye may look and still look at it, in radians. */
const ABOUT = 0.1;

/** How far off a bubble's middle an eye may look and still look at it, in the bubble's own reaches: enough to take in its talker's face. */
const FACED = 1.7;

/**
 * The one of `bubbles` an eye at `ear` looks at, or whose talker it looks in
 * the face, the one nearest to straight ahead: as far off as they may be heard
 * from, with no wall between.
 */
export function bubbleSeen(
  ear: Pose,
  bubbles: readonly Bubble[],
): Bubble | null {
  let seen: Bubble | null = null;
  let least = Infinity;
  for (const bubble of bubbles) {
    const { position, sidesOff, walls } = reachOf(plantedWalls, ear, bubble);
    if (walls > 0 || sidesOff >= LAWS.voice.carries) continue;
    const [right, up, back] = position;
    const off = Math.atan2(Math.hypot(right, up), -back);
    const wide = Math.max(ABOUT, Math.atan2(FACED * bubble.reach, sidesOff));
    if (off < wide && off < least) {
      seen = bubble;
      least = off;
    }
  }
  return seen;
}
