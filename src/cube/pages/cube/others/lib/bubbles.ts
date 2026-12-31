import { pick } from '@/kernel/shared/lib/collections';

import type { Reach } from '@/scene/shared/lib/plane';

import type { Loud } from '@/sound/shared/signal';

import type { Badged } from '@/cube/shared/backend-protocol';
import { FOV_Y } from '@/cube/shared/lib/body';
import type { Pose, Stationed, Vec3 } from '@/cube/entities/world';
import type { Someone } from '@/cube/features/happenings';
import { plantedWalls } from '@/cube/features/player';
import { LAWS, levelAt } from '@/cube/features/sound';
import { bubbleOf, type Talk } from '@/cube/features/talk';

import { reachOf } from './earshot';
import { bodyOn, type Track } from './visitors';

/** Whoever is drawn as `someone`, as their bubble hangs by them. */
export const talkerOf = (someone: Someone) => ({
  ...pick(someone, 'room', 'yaw', 'scale'),
  at: someone.feet,
});

/** A bubble somebody has up in their room: its middle, how far it reaches from there, the place just over it, and whose it is, by their badge. */
export type Bubble = Stationed & Reach & Required<Badged> & { above: Vec3 };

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

/** Whoever talks near an ear, as loud as they are there. */
export type Talker = Required<Badged> &
  Loud & {
    /** Whether the eye there is on them, as `bubbleSeen` has it. */
    isFaced: boolean;
  };

/** Whoever has one of `bubbles` up, for an ear at `ear`. */
export function talkersNear(ear: Pose, bubbles: readonly Bubble[]): Talker[] {
  const faced = bubbleSeen(ear, bubbles);
  return bubbles.map((bubble) => ({
    ...pick(bubble, 'badge'),
    loudness: levelAt(LAWS.voice, reachOf(plantedWalls, ear, bubble)),
    isFaced: bubble === faced,
  }));
}

/** A place on the screen, in shares of it from its left and from its top. */
export type OnScreen = readonly [across: number, down: number];

/** How far over the top of the screen the place over a bubble may be with the bubble itself still in view, in shares of the screen. */
const OVER_TOP = 0.5;

/** Where an eye at `eye` sees the place just over `bubble`, on a screen `aspect` wide per unit of height; null where the bubble is out of view, or behind a wall. */
export function overBubble(
  eye: Pose,
  { room, above }: Bubble,
  aspect: number,
): OnScreen | null {
  const { position, walls } = reachOf(plantedWalls, eye, { room, at: above });
  const [right, up, back] = position;
  if (walls > 0 || back >= 0) return null;
  const halfTall = -back * Math.tan(FOV_Y / 2);
  const across = (1 + right / (halfTall * aspect)) / 2;
  const down = (1 - up / halfTall) / 2;
  const isInView = across >= 0 && across <= 1 && down >= -OVER_TOP && down <= 1;
  return isInView ? [across, down] : null;
}
