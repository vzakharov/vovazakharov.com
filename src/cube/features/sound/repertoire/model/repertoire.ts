import { pathHash } from '@/dice/shared/roll';

import type { Underfoot } from '@/cube/shared/lib/acoustics';
import type { Rendering } from '@/cube/shared/lib/rendering';

import { atOnce, isWhole, piecework } from '../../dsp';
import { plasticStep } from '../../steps';
import { paperFire, waterOnBody, waterOnTile } from './loops';
import { hiss, ignition, stinger } from './shots';

/**
 * A mannequin's voice, which whoever keeps the voices gives: the `which`th of
 * the screams `seed` has in it, `screams` in all, and the sigh it is put out with.
 */
export type Cries = {
  screams: number;
  scream: (seed: number, which: number) => Rendering;
  relief: (seed: number) => Rendering;
};

/** The rate everything but the voice is made at. */
const RATE = 32_000;

/** How many different steps a gait is made of. */
const TREADS_KEPT = 6;

/** Milliseconds a mannequin's voice is kept after it was last heard. */
const KEPT = 60_000;

const SHOTS = { ignition, hiss, stinger } as const;
const LOOPS = {
  fire: paperFire,
  tile: waterOnTile,
  body: waterOnBody,
} as const;

type Sounds = Map<string, Rendering>;

/**
 * Every sound the bodies make, each made between frames from the first time it
 * is asked for and null until it is whole, so what may not come late is asked
 * for early.
 */
export function repertoire(cries: Cries) {
  const { add, stop } = piecework();
  const word = pathHash('0');
  const sounds: Sounds = new Map();
  const voices = new Map<number, { said: Sounds; heardAt: number }>();

  const made = (
    kept: Sounds,
    name: string,
    make: () => Rendering,
  ): Rendering | null => {
    let sound = kept.get(name);
    if (sound === undefined) {
      sound = make();
      kept.set(name, sound);
      add(sound);
    }
    return isWhole(sound) ? sound : null;
  };

  const saidBy = (seed: number, nowMs: number): Sounds => {
    const voice = voices.get(seed) ?? {
      said: new Map<string, Rendering>(),
      heardAt: nowMs,
    };
    voice.heardAt = nowMs;
    voices.set(seed, voice);
    return voice.said;
  };

  return {
    shot: (name: keyof typeof SHOTS) =>
      made(sounds, name, () =>
        atOnce(RATE, (rate) => SHOTS[name](word(`bodies/${name}`), rate)),
      ),
    loop: (name: keyof typeof LOOPS) =>
      made(sounds, name, () => LOOPS[name](word(`bodies/${name}`), RATE)),
    /** The `count`th step of a gait. */
    step: (footing: Underfoot, strength: number, count: number) => {
      const which = ((count % TREADS_KEPT) + TREADS_KEPT) % TREADS_KEPT;
      const name = `step/${footing}/${String(strength)}/${String(which)}`;
      return made(sounds, name, () =>
        atOnce(RATE, (rate) =>
          plasticStep(footing, strength, word(name), rate),
        ),
      );
    },
    scream: (seed: number, which: number, nowMs: number) =>
      made(saidBy(seed, nowMs), String(which), () => cries.scream(seed, which)),
    relief: (seed: number, nowMs: number) =>
      made(saidBy(seed, nowMs), 'relief', () => cries.relief(seed)),
    /** Lets go of the voices nobody has heard for a while. */
    forget: (nowMs: number) => {
      for (const [seed, { heardAt }] of voices) {
        if (nowMs - heardAt > KEPT) voices.delete(seed);
      }
    },
    stop,
  };
}
