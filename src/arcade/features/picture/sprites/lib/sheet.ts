import { downOf, eastOf, HEADINGS } from '@/arcade/shared/headings';
import type { Rolls } from '@/arcade/shared/rolls';
import type { Figure } from '@/arcade/entities/game';

import type { Canvas, Span } from '../../canvas';
import { INK, SLOT, type Slot } from '../../colour';
import { PLANS } from '../config/plans';
import type { Eyes, Facing, Growth } from '../model/growth';
import type { Part } from '../model/parts';
import { hollowed, outlined, rastered, shaded, type Shading } from './raster';
import { type Stroke, traced, wired } from './trace';

/** What it is to the player to meet a thing. */
export type Bearing = 'you' | 'harm' | 'want' | 'else';

/** A thing there are pictures of: `key` is its own among a machine's things, its dice and its place on the sheet. */
export type Thing = {
  key: number;
  figure: Figure;
  lit: boolean;
  bearing: Bearing;
};

/** What a thing is doing in a picture of it. */
export type Pose = {
  /** Which of its four pictures; any whole number goes round them. */
  step: number;
  heading: number;
};

export type Tells = 'rims' | 'hollow' | 'none';

/** What all of one machine's pictures have in common. */
export type Manner = {
  eyes: Eyes;
  shading: Shading;
  /** What a line round every picture is of; null for none. */
  outline: Slot | null;
  /**
   * How a thing's bearing is seen: the player and what harms with a line of
   * its own ink round each, or, where there is but one colour, what is wanted
   * hollow and all else solid; by nothing but the rows of inks where dots are
   * too few.
   */
  tells: Tells;
  /** How far a line drawing may stray from the thing: the more, the plainer. */
  slack: number;
  /** Whether pictures are the line drawings themselves, where they are large enough to be told from a blot. */
  isWire: boolean;
};

/** A machine's pictures of things, each drawn once. */
export type Sheet = {
  tells: Tells;
  facing: (thing: Thing) => Facing;
  /** In dots, `span` large. */
  drawn: (thing: Thing, pose: Pose, span: Span) => Canvas;
  /** In lines, pointing right where it is to be turned. */
  lined: (thing: Thing, pose: Pose) => readonly Stroke[];
};

/** The ink of the line round a thing that has one of its own. */
const RIMS: Partial<Record<Bearing, number>> = {
  you: INK.rim,
  harm: INK.harm,
};

/** How many dots each way a thing is before lines are drawn round it. */
const TRACED = 34;

/** How many dots each way a picture of one colour needs to be shaded. */
const SHADED = 20;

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
  const keyOf = (
    { key, lit, bearing }: Thing,
    { step, heading }: Pose,
  ): string =>
    `${String(key)}/${bearing}/${String(lit)}/${String(step)}/${String(heading)}`;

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
    tells: manner.tells,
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
      const least = Math.min(wide, tall);
      const rim =
        manner.tells === 'rims' && least >= 9
          ? (RIMS[thing.bearing] ?? manner.outline)
          : manner.outline;
      const plain = rastered(grown(thing, pose), {
        wide,
        tall,
        turn,
        margin: rim === null || least < 9 ? 0 : 1,
      });
      // A screen of dots over so few of them would eat the picture.
      const isCoarse = manner.tells === 'hollow' && least < SHADED;
      const lit = isCoarse ? plain : shaded(plain, manner.shading);
      const isHollow =
        manner.tells === 'hollow' && thing.bearing === 'want' && least >= 7;
      const picture = isHollow
        ? hollowed(plain)
        : rim === null
          ? lit
          : outlined(lit, rim);
      pictures.set(key, picture);
      return picture;
    },
    lined,
  };
}

export const OUTLINES = [null, SLOT.dark, SLOT.dark, SLOT.white] as const;
