import type { Stamped } from '@/kernel/shared/typings';

import { clamp } from '@/scene/shared/lib/ease';

import {
  type Line,
  type Lips,
  lipsOf,
  uttering,
  type Voiced,
} from '@/sound/shared/speech';

import type { Setting, Vec3 } from '@/cube/entities/world';
import type { Stay } from '@/cube/features/creatures';

import { type LastingAct, type NightScene, secondOf } from '../../scene';

/** A line in the voice of whoever says it. */
type InVoice = Voiced & { line: Line };

/** The same, and the mouth that goes with it. */
type Spoken = InVoice & { lips: Lips };

/** All somebody says in a stay, in order, each `at` a second of the night, and where their mouth is at one. */
type Talk<Said> = {
  says: ReadonlyArray<Said & Stamped>;
  mouthBy: (t: number) => Vec3;
};

/** How loud a creature speaks, 1 being beside the ear, and how many seconds ahead of a word that is told of. */
const SPEAKS_AT = 0.85;
const AHEAD = 8;

/** Somebody who says things: `voiced` is how one sounds, found once for each `keyOf` it. */
export function talker<Said>(
  keyOf: (said: Said) => string,
  voiced: (said: Said) => InVoice,
) {
  const known = new Map<string, Spoken>();

  const spokenBy = (said: Said): Spoken => {
    const key = keyOf(said);
    const found = known.get(key);
    if (found !== undefined) return found;
    const { line, voice } = voiced(said);
    const made = { line, voice, lips: lipsOf(line, voice) };
    known.set(key, made);
    return made;
  };

  return {
    /** How a thing said sounds, and the mouth that goes with it. */
    spokenBy,
    /** How far open the mouth is at `t`, saying whatever of `says` it is saying then. */
    mouthAt: (says: Talk<Said>['says'], t: number): number => {
      const now = says.findLast(({ at }) => at <= t);
      return now === undefined ? 0 : spokenBy(now).lips.openAt(t - now.at);
    },
    /** Whatever is being said, or is about to be, `talkIn` being the talk of a stay. */
    talkHeard: (
      scene: NightScene,
      talkIn: (stay: Stay, setting: Setting) => Talk<Said>,
    ): ReturnType<LastingAct> => {
      const { creature, night, stays, settingOf, sinceDusk: since } = scene;
      return stays.flatMap((stay) => {
        const { room, from, to } = stay;
        const isOn = since > from - AHEAD && since < to;
        const setting = isOn ? settingOf(room) : null;
        if (setting === null) return [];
        const { says, mouthBy } = talkIn(stay, setting);
        return says.flatMap((said) => {
          const { at } = said;
          if (since <= at - AHEAD) return [];
          const { line, voice, lips } = spokenBy(said);
          const { seconds } = lips;
          if (since >= at + seconds) return [];
          return [
            {
              id: `${creature.name}/${String(night)}/${at.toFixed(2)}`,
              cue: 'voice' as const,
              room,
              source: mouthBy(clamp(since, at, at + seconds)),
              loudness: SPEAKS_AT,
              sinceEpoch: secondOf(scene, at),
              seconds,
              made: (rate: number) => uttering(line, voice, rate),
              muffledAt: Infinity,
            },
          ];
        });
      });
    },
  };
}
