import { downOf, eastOf, HEADINGS } from '@/arcade/shared/headings';
import type { Rolls } from '@/arcade/shared/rolls';
import type { Figure } from '@/arcade/entities/game';

import type { Canvas, Span } from '../../canvas';
import { SLOT, type Slot } from '../../colour';
import { PLANS } from '../config/plans';
import type { Eyes, Facing, Growth } from '../model/growth';
import type { Part } from '../model/parts';
import { outlined, rastered, shaded, type Shading } from './raster';
import { type Stroke, traced, wired } from './trace';

/** A thing there are pictures of: `key` is its own among a machine's things, its dice and its place on the sheet. */
export type Thing = { key: number; figure: Figure; lit: boolean };

/** What a thing is doing in a picture of it. */
export type Pose = {
  /** Which of its four pictures; any whole number goes round them. */
  step: number;
  heading: number;
};

/** What all of one machine's pictures have in common. */
export type Manner = {
  eyes: Eyes;
  shading: Shading;
  /** What a line round every picture is of; null for none. */
  outline: Slot | null;
  /** How far a line drawing may stray from the thing: the more, the plainer. */
  slack: number;
  /** Whether pictures are the line drawings themselves, where they are large enough to be told from a blot. */
  isWire: boolean;
};

/** A machine's pictures of things, each drawn once. */
export type Sheet = {
  facing: (thing: Thing) => Facing;
  /** In dots, `span` large. */
  drawn: (thing: Thing, pose: Pose, span: Span) => Canvas;
  /** In lines, pointing right where it is to be turned. */
  lined: (thing: Thing, pose: Pose) => readonly Stroke[];
};

/** How many dots each way a thing is before lines are drawn round it. */
const TRACED = 34;

/** How many dots each way a line drawing needs. */
const WIRED = 11;

/** Eight ways of looking are as many as an eye of three dots shows. */
const EIGHTH = HEADINGS / 8;

export function sheetOf(manner: Manner, rolls: Rolls): Sheet {
  const pictures = new Map<string, Canvas>();
  const drawings = new Map<string, readonly Stroke[]>();

  const grown = (thing: Thing, { step, heading }: Pose): Part[] => {
    const dice = rolls.under(String(thing.key));
    const growth: Growth = {
      share: dice.share,
      happens: dice.happens,
      among: dice.among,
      step,
      sway: [0, 1, 0, -1][step] ?? 0,
      look: [eastOf(heading), downOf(heading)],
      eyes: manner.eyes,
      lit: thing.lit,
    };
    return PLANS[thing.figure].grow(growth);
  };
  /** The same pose for all that would look alike. */
  const settled = ({ figure }: Thing, { step, heading }: Pose): Pose => {
    const { facing } = PLANS[figure];
    const ways = {
      round: Math.round(heading) % HEADINGS,
      side: 0,
      front: (Math.round(heading / EIGHTH) * EIGHTH) % HEADINGS,
    };
    return { step: ((step % 4) + 4) % 4, heading: ways[facing] };
  };
  const keyOf = ({ key, lit }: Thing, { step, heading }: Pose): string =>
    `${String(key)}/${String(lit)}/${String(step)}/${String(heading)}`;

  const lined: Sheet['lined'] = (thing, asked) => {
    const pose = settled(thing, asked);
    const key = keyOf(thing, pose);
    const known = drawings.get(key);
    if (known !== undefined) return known;
    const drawing = traced(
      rastered(grown(thing, pose), {
        wide: TRACED,
        tall: TRACED,
        turn: 0,
        margin: 1,
      }),
      manner.slack,
    );
    drawings.set(key, drawing);
    return drawing;
  };

  return {
    facing: ({ figure }) => PLANS[figure].facing,
    drawn: (thing, asked, { wide, tall }) => {
      const pose = settled(thing, asked);
      const key = `${keyOf(thing, pose)}/${String(wide)}/${String(tall)}`;
      const known = pictures.get(key);
      if (known !== undefined) return known;
      const turns = PLANS[thing.figure].facing === 'round';
      const turn = turns ? (pose.heading / HEADINGS) * 2 * Math.PI : 0;
      if (manner.isWire && Math.min(wide, tall) >= WIRED) {
        const wire = wired(lined(thing, pose), { wide, tall }, turn);
        pictures.set(key, wire);
        return wire;
      }
      const plain = rastered(grown(thing, pose), {
        wide,
        tall,
        turn,
        margin: manner.outline === null || Math.min(wide, tall) < 9 ? 0 : 1,
      });
      const lit = shaded(plain, manner.shading);
      const picture =
        manner.outline === null ? lit : outlined(lit, manner.outline);
      pictures.set(key, picture);
      return picture;
    },
    lined,
  };
}

export const OUTLINES = [null, SLOT.dark, SLOT.dark, SLOT.white] as const;
