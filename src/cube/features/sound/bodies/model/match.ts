import { clamp01 } from '@/scene/shared/lib/ease';

import { MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';

import type { repertoire } from '../../repertoire';
import type { Follower, Following, LetGo } from './follower';

/** Where a match is held, in room sides from the head. */
const HELD = [0.05, -0.05, -0.14] as const;

/** How loud its flame burns, and its last moment is. */
const BURNS = 0.13;
const ENDS = 0.3;

/** Seconds from the strike to the flare giving way to the flame. */
const STEADY = [0.5, 1.4] as const;

/** Seconds before its end over which the flame sinks, and to what share. */
const SINKS = 3;
const SUNK = 0.55;

/** Seconds a match blown out takes to fall silent, and one that burnt down. */
const BLOWN = 0.05;
const SPENT = 0.12;

const STRANDS = ['flame', 'end'] as const;

/** How loud the flame is `age` seconds after it was struck, its loudest 1. */
export const flameAt = (age: number): number =>
  clamp01((age - STEADY[0]) / (STEADY[1] - STEADY[0])) *
  (SUNK + (1 - SUNK) * clamp01((MATCH_BURNS_FOR - age) / SINKS));

type Burning = {
  struckAt: number;
  source: Follower<(typeof STRANDS)[number]>;
  flame: LetGo | null;
  ended: boolean;
};

/**
 * The match in the player's own fingers. Its strike and its flare are cues;
 * this is what follows them: the flame, and its going out when it has burnt
 * for as long as a match does.
 */
export function matchHeard(
  follow: Following['follow'],
  sounds: ReturnType<typeof repertoire>,
) {
  let burning: Burning | null = null;
  const letGo = (tail: number): void => {
    burning?.source.letGo(tail);
    burning = null;
  };
  return {
    /** The match struck at `struckAt`, or null where none is lit. */
    burn: (struckAt: number | null, nowMs: number): void => {
      if (burning !== null && burning.struckAt !== struckAt) letGo(BLOWN);
      if (struckAt === null) return;
      const age = (nowMs - struckAt) / 1000;
      if (burning === null) {
        if (age >= MATCH_BURNS_FOR) return;
        const source = follow(STRANDS);
        if (source === null) return;
        burning = { struckAt, source, flame: null, ended: false };
      }
      burning.source.place({
        position: [...HELD],
        dulledAt: 16_000,
        reverb: 0.15,
        levels: { flame: BURNS * flameAt(age), end: ENDS },
      });
      const flame = sounds.loop('match');
      const end = sounds.shot('burntDown');
      if (age >= MATCH_BURNS_FOR) {
        if (burning.ended || end === null) return;
        burning.ended = true;
        burning.flame?.(SPENT);
        burning.source.play('end', end);
      } else if (flame !== null) {
        burning.flame ??= burning.source.play('flame', flame, { loop: true });
      }
    },
    letGo,
  };
}
