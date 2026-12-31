import { lerp, smooth, smoothstep } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { OfNight } from '@/cube/entities/world';

import {
  type Body,
  type Feet,
  type Limbs,
  type Side,
  strided,
} from '../../figure';
import { during, LOUD, stepsOn } from '../../numbers';
import type { Both } from '../../round';

/** Beats a passage takes. */
export const PASSAGE = 4;

/** What a way is danced with, `strut` being no more than one step after another. */
const PASSAGES = [
  'skip',
  'hopscotch',
  'spin',
  'leap',
  'kick',
  'sideways',
  'backwards',
  'strut',
] as const;

/** A passage of a way: what is danced, and to which side, 1 being the left. */
export type Passage = { does: (typeof PASSAGES)[number]; towards: 1 | -1 };

/** The same, and how well the big one has grasped it, 0 to 1. */
export type Shown = Passage & { grasp: number };

const rolls = rollWith(
  roll.over(
    roll.key({ night: roll.int, nth: roll.int }),
    roll.struct({
      does: roll.pick(PASSAGES.length),
      towards: roll.pick(2),
      grasp: roll.uniform(0, 1),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/dancing-one/passages/${path}`),
);

/** The passage begun on the `nth` four beats of a night. */
export function passageOf({ night, nth }: OfNight & { nth: number }): Shown {
  const { does, towards, grasp } = rolls.at({ night, nth });
  return {
    does: PASSAGES[does] ?? 'strut',
    towards: towards === 0 ? 1 : -1,
    grasp,
  };
}

/** How one dances: how big its steps are and how high its hops, how many beats it takes to turn half round, and how many times round it goes in a spin. */
type Manner = Record<'steps' | 'hops' | 'halfTurn' | 'rounds', number>;

const MANNERS: Both<Manner> = {
  feet: { steps: 1, hops: 1, halfTurn: 1, rounds: 2 },
  body: { steps: 1.1, hops: 0.4, halfTurn: 1.8, rounds: 1 },
};

/** How far round one is `turnedBy` a passage, in radians, and by how much its feet go along with that rather than stay where they are put, 0 to 1. */
export type Turned = { turnedBy: number; carried: number };

/** What a passage does to one on its way: how that is turned, and what is added to how it is held. */
export type Moves<Shape> = Turned & { held: Partial<Shape> };

/** An arc from 0 at 0 to 1 half way and back to 0 at 1; 0 past either. */
const arc = (share: number): number =>
  share > 0 && share < 1 ? 4 * share * (1 - share) : 0;

/** 1 for as long as a passage lasts, but for the half beats it takes to be got into and out of. */
const throughout = (into: number): number =>
  during(into, [0, 0.5, PASSAGE - 0.5, PASSAGE]);

const sideOf = (towards: number): Side => (towards === 1 ? 'left' : 'right');

/** What one foot of the two does. */
const footed = (
  side: Side,
  { ahead = 0, up = 0, aside = 0 },
): Partial<Limbs> => ({
  [`${side}Ahead`]: ahead,
  [`${side}Up`]: up,
  [`${side}Aside`]: aside,
});

const RAISED = { up: 58, aside: -26 };
const HOPPED = ['leftUp', 'rightUp', 'leftAside', 'rightAside'] as const;

/** Where the feet are on their way from one square of a hopscotch to the next: on one, on both, and on the other. */
function hopscotched(into: number, towards: number): Partial<Limbs> {
  const squares: ReadonlyArray<Partial<Limbs>> = [
    {},
    footed(sideOf(towards), RAISED),
    { leftAside: 34, rightAside: 34 },
    footed(sideOf(-towards), RAISED),
    {},
  ];
  const nth = Math.floor(into);
  const [from = {}, to = {}] = squares.slice(nth);
  const share = smooth(into - nth);
  return Object.fromEntries(
    HOPPED.map((limb) => [limb, lerp(from[limb] ?? 0, to[limb] ?? 0, share)]),
  );
}

/** How far through a leap a passage of two is: from its second beat on, and from its fourth. */
const leapt = (into: number): number => arc(into < 2 ? into - 1 : into - 3);

/** How far out a kick is, 0 to 1: one to every beat. */
const kicked = (into: number): number => arc(into - Math.floor(into)) ** 2;

/** A passage in either's manner, `into` its beats: at both its ends one is as one was. */
function movesOf(
  { does, towards }: Passage,
  into: number,
  { steps: big, hops, halfTurn, rounds }: Manner,
): Moves<Limbs & { up: number }> {
  const beat = Math.floor(into);
  const phase = into - beat;
  const steps = stepsOn(beat);
  const [still, high] = [{ turnedBy: 0, carried: 0 }, hops * arc(phase)];
  const sized = (limbs: Partial<Limbs>) => strided(limbs, big);
  switch (does) {
    case 'skip': {
      const lifted = sized(footed(steps, { up: 44 * arc(phase) }));
      return {
        ...still,
        held: { up: 0.032 * hops * arc(2 * phase), ...lifted },
      };
    }
    case 'hopscotch': {
      return {
        turnedBy: 0,
        carried: throughout(into),
        held: { up: 0.036 * high, ...sized(hopscotched(into, towards)) },
      };
    }
    case 'spin': {
      const tight = throughout(into);
      const isOff = beat === 1 || beat === 2;
      return {
        turnedBy: towards * rounds * 2 * Math.PI * smoothstep(0.1, 3.4, into),
        carried: tight,
        held: {
          up: (isOff ? 0.05 : 0.018) * high,
          leftAside: -30 * tight,
          rightAside: -30 * tight,
        },
      };
    }
    case 'leap': {
      const over = leapt(into);
      const leads = into < 2 ? towards : -towards;
      return {
        turnedBy: 0,
        carried: smoothstep(0, 0.9, over),
        held: {
          up: 0.055 * hops * over,
          ...sized(footed(sideOf(leads), { ahead: 96 * over, up: 30 * over })),
          ...sized(
            footed(sideOf(-leads), { ahead: -104 * over, up: 42 * over }),
          ),
        },
      };
    }
    case 'kick': {
      const out = kicked(into);
      const flung = footed(steps, { ahead: 78 * out, up: 84 * out });
      return { ...still, held: sized(flung) };
    }
    case 'sideways': {
      const aside = during(into, [0, 0.9, 3.1, PASSAGE]);
      const lifted = footed(steps, { up: 20 * arc(phase) });
      const turnedBy = towards * (Math.PI / 2) * aside;
      return { turnedBy, carried: 0, held: sized(lifted) };
    }
    // Half round, and by the end the rest of the way.
    case 'backwards': {
      const round =
        smoothstep(0, halfTurn, into) +
        smoothstep(PASSAGE - halfTurn, PASSAGE, into);
      return { turnedBy: towards * Math.PI * round, carried: 0, held: {} };
    }
    case 'strut': {
      return { ...still, held: {} };
    }
    default: {
      throw new TypeError(`Not a passage: ${String(does satisfies never)}`);
    }
  }
}

/** A passage as the feet dance it. */
export function feetIn(passage: Passage, into: number): Moves<Feet> {
  const { held, ...moves } = movesOf(passage, into, MANNERS.feet);
  const { does } = passage;
  return {
    ...moves,
    held: {
      ...held,
      dip: does === 'spin' ? 26 * during(into, [0, 0.5, 0.6, 1.2]) : 0,
      bow: does === 'kick' ? -0.12 * kicked(into) : 0,
    },
  };
}

/** Whether the big one gets a passage wrong: less often as the night goes, as in a lesson. */
export const isMuddled = ({ grasp }: Shown, nightSpent: number): boolean =>
  grasp < lerp(0.5, 0.08, nightSpent);

/** How the big one has its sleeves: flung so many radians out, and how far folded over its head, 0 to 1. */
export type Sleeves = Record<'flung' | 'folded', number>;

/** What else it does with itself, trying: with its sleeves, how giddy it is after, and how far down on its hems it comes. */
function effortOf(does: Passage['does'], into: number) {
  const phase = into - Math.floor(into);
  const steady = throughout(into);
  const none = { flung: 0, folded: 0, giddy: 0, sags: 0 };
  switch (does) {
    case 'skip': {
      return { ...none, flung: 0.22 * arc(phase) };
    }
    case 'hopscotch': {
      const hop = steady * arc(phase);
      return { ...none, flung: 0.4 * hop, sags: 0.11 * (steady - hop) };
    }
    case 'spin': {
      return {
        ...none,
        folded: during(into, [0, 1, 2.3, 3.6]),
        giddy: during(into, [2.5, 3, 3.2, PASSAGE]),
      };
    }
    case 'leap': {
      const lands = during(into, [1.9, 2.1, 2.2, 2.9]);
      const gathers = during(into, [0.4, 0.8, 0.9, 1.3]);
      return {
        ...none,
        flung: 0.32 * leapt(into),
        sags: 0.16 * (lands + gathers),
      };
    }
    case 'kick': {
      return { ...none, flung: 0.25 * kicked(into) };
    }
    case 'sideways': {
      return { ...none, flung: 0.35 * steady };
    }
    case 'backwards': {
      return { ...none, folded: 0.6 * during(into, [0, 1, 3, PASSAGE]) };
    }
    case 'strut': {
      return none;
    }
    default: {
      throw new TypeError(`Not a passage: ${String(does satisfies never)}`);
    }
  }
}

/**
 * A passage as the big one has it from them: lower and heavier, and `muddled`
 * the other way round and all but over its own hems by the end.
 */
export function bodyIn(
  passage: Passage,
  into: number,
  muddled: boolean,
): Moves<Body> & { sleeves: Sleeves } {
  const { does } = passage;
  const towards = muddled ? -passage.towards : passage.towards;
  const tried: Passage = { does, towards: towards === 1 ? 1 : -1 };
  const { held, ...moves } = movesOf(tried, into, MANNERS.body);
  const { flung, folded, giddy, sags } = effortOf(does, into);
  const trips = muddled ? during(into, [2.8, 3.3, 3.4, PASSAGE]) : 0;
  return {
    ...moves,
    sleeves: { flung, folded },
    held: {
      ...held,
      crumple: sags + 0.12 * trips,
      nod: 0.35 * giddy,
      lean:
        towards * (0.13 * giddy * Math.sin(2 * Math.PI * into) + 0.17 * trips),
    },
  };
}

/** The beats of a passage something lands on, and how loud that is. */
type Landings = ReadonlyArray<readonly [beat: number, loudness: number]>;

/** How loud a step of a way is, in a passage or not. */
export const FOOTFALL = 0.7 * LOUD;
const [HOP, THUD] = [0.4 * LOUD, 1.4 * LOUD];

const LANDINGS: Partial<Record<Passage['does'], Landings>> = {
  // A step and a hop to every beat.
  skip: Array.from({ length: 2 * PASSAGE }, (_, half) => [
    half / 2,
    half % 2 === 0 ? FOOTFALL : HOP,
  ]),
  hopscotch: [
    [0, FOOTFALL],
    [1, LOUD],
    [2, THUD],
    [3, LOUD],
  ],
  spin: [
    [0, FOOTFALL],
    [1, HOP],
    [2, THUD],
    [3, THUD],
  ],
  leap: [
    [0, FOOTFALL],
    [1, FOOTFALL],
    [2, THUD],
    [3, FOOTFALL],
  ],
};

const EVERY_BEAT: Landings = Array.from({ length: PASSAGE }, (_, beat) => [
  beat,
  FOOTFALL,
]);

export const landingsIn = ({ does }: Passage): Landings =>
  LANDINGS[does] ?? EVERY_BEAT;
