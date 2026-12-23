import { type Dice, diceOf, rollsUnder, wholeBetween } from './chance';
import type { Line } from './line';
import { breath, flat, type Vocal, voiced } from './vocal';

/** A gasp before a cry: whoever screams all day has to breathe in. */
const gasp = (dice: Dice) => breath(0.25 + 0.2 * dice('gasp'), 1.3, 0.05);

/** Semitones a cry tops out at over the voice's own pitch. */
const topOf = (dice: Dice): number => wholeBetween(13, 18, dice('top'));

/** Up at once, held, and let go of: what anybody would do. */
const shriek: Vocal = (dice) => {
  const top = topOf(dice);
  return {
    text: 'aaAAAAaah!',
    phones: [
      gasp(dice),
      voiced('ah', [top - 9, top], 0.35, { loud: 0.9 }),
      voiced('aa', [top, top - 1], 1.4 + 0.9 * dice('long'), { loud: 1.2 }),
      voiced('ae', [top - 1, top - 11], 0.45, { ease: 0.1 }),
    ],
  };
};

/** Round and round like an engine on its way to the fire it is itself. */
const siren: Vocal = (dice) => {
  const top = topOf(dice);
  const turns = wholeBetween(2, 3, dice('count'));
  return {
    text: Array.from({ length: turns }, () => 'oooWAAAooo').join(''),
    phones: [
      gasp(dice),
      ...Array.from({ length: turns }, () => [
        voiced('uw', [top - 9, top - 2], 0.45),
        voiced('aa', [top, top - 1], 0.4, { loud: 1.2 }),
        voiced('uw', [top - 2, top - 9], 0.4),
      ]).flat(),
    ],
  };
};

/** One long cry shaken to pieces by the feet under it. */
const jolted: Vocal = (dice) => {
  const top = topOf(dice);
  const steps = wholeBetween(8, 12, dice('count'));
  return {
    text: Array.from({ length: steps }, () => 'ah').join('-'),
    phones: [
      gasp(dice),
      ...Array.from({ length: steps }, (_, n) => {
        const high = top - (n % 2 === 0 ? 0 : 4) - 0.3 * n;
        return [
          voiced('aa', [high + 1, high - 2], 0.24, { loud: 1.1 }),
          breath(0.12, 0.8, 0.01),
        ];
      }).flat(),
    ],
  };
};

/** Quick yelps, each as if it had only now noticed. */
const yelps: Vocal = (dice) => {
  const top = topOf(dice) + 1;
  const count = wholeBetween(3, 5, dice('count'));
  return {
    text: Array.from({ length: count }, () => 'yai!').join(' '),
    phones: [
      gasp(dice),
      ...Array.from({ length: count }, (_, n) => [
        { phone: 'y' } as const,
        voiced('ay', [top - (n % 3), top - 9], 0.42, { loud: 1.1 }),
        {
          phone: 'pau',
          beats: 0.12 + 0.25 * dice(`gap/${String(n)}`),
        } as const,
      ]).flat(),
    ],
  };
};

/** The holler of somebody stepping off a cliff, all the way to the bottom. */
const falling: Vocal = (dice) => {
  const top = topOf(dice) + 1;
  return {
    text: 'yaaAAAhoooooo…',
    phones: [
      gasp(dice),
      { phone: 'y' },
      voiced('aa', [top - 7, top], 0.4, { loud: 1.1 }),
      voiced('aa', [top, top], 0.45, { loud: 1.2 }),
      voiced('ow', [top, top - 17], 1.5 + 0.8 * dice('long'), { ease: 0.2 }),
    ],
  };
};

/** A voice breaking: from the chest to a squeak and back, over and over. */
const cracked: Vocal = (dice) => {
  const low = wholeBetween(5, 8, dice('low'));
  const breaks = wholeBetween(2, 4, dice('count'));
  return {
    text: Array.from({ length: breaks }, () => 'aAa').join(''),
    phones: [
      gasp(dice),
      ...Array.from({ length: breaks }, (_, n) => [
        voiced('aa', [low + n, low + n + 1], 0.35, { loud: 1.2 }),
        voiced('ae', [low + 14, low + 13], 0.16, { loud: 0.9 }),
      ]).flat(),
      voiced('aa', [low + 3, low - 5], 0.5, { ease: 0.1 }),
    ],
  };
};

/** Blowing on itself, which does not help, and saying so. */
const puffing: Vocal = (dice) => {
  const puffs = wholeBetween(3, 5, dice('count'));
  const top = topOf(dice);
  return {
    text: `${Array.from({ length: puffs }, () => 'hoo').join(' ')} AAH!`,
    phones: [
      ...Array.from({ length: puffs }, (_, n) => [
        breath(0.16, 1.6, 0.02),
        voiced('uw', [2 + n, 6 + n], 0.2, { loud: 0.8 }),
      ]).flat(),
      breath(0.2, 1.4, 0.03),
      voiced('aa', [top - 4, top], 0.25, { loud: 1.1 }),
      voiced('ae', [top, top - 5], 0.7, { loud: 1.2, ease: 0.06 }),
    ],
  };
};

/** A cry with a hand flapping over its mouth. */
const flapped: Vocal = (dice) => {
  const top = topOf(dice) - 1;
  const flaps = wholeBetween(6, 9, dice('count'));
  return {
    text: `${Array.from({ length: flaps }, () => 'wa').join('')}h!`,
    phones: [
      gasp(dice),
      ...Array.from({ length: flaps }, (_, n) => {
        const at = top + (n / flaps) * 3;
        return [
          { phone: 'w', note: at - 2, slide: at } as const,
          voiced('aa', [at, at], 0.2, { loud: 1.1 }),
        ];
      }).flat(),
    ],
  };
};

const CRIES = [
  shriek,
  jolted,
  falling,
  yelps,
  siren,
  puffing,
  cracked,
  flapped,
] as const;

/** How many different screams one mannequin has in it. */
export const SCREAMS = CRIES.length;

/**
 * The `which`th scream of the mannequin rolled from `seed`: no words. Every
 * mannequin has one of each kind, and no two mannequins the same one.
 */
export function screamFor(seed: number, which: number): Line {
  const cry = CRIES[which % SCREAMS] ?? shriek;
  return flat(cry(rollsUnder(diceOf(seed), `scream/${String(which)}`)));
}

/** What it says as the water puts it out: the only thing it ever enjoys. */
export const reliefFor = (seed: number): Line => {
  const dice = rollsUnder(diceOf(seed), 'relief');
  return flat({
    text: 'ooh… aah…',
    phones: [
      voiced('uw', [4, 9], 0.45, { loud: 0.7, ease: 0.08 }),
      breath(0.3, 0.6, 0.08),
      voiced('aa', [7, -4 - 3 * dice('depth')], 1.4 + 0.5 * dice('long'), {
        loud: 0.8,
        ease: 0.3,
      }),
      breath(1, 0.7, 0.3),
    ],
  });
};
