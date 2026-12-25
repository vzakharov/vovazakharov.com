import { downOf, eastOf, HEADINGS } from '@/arcade/shared/headings';
import type { Rolls } from '@/arcade/shared/rolls';
import type { Figure } from '@/arcade/entities/game';

import {
  type Canvas,
  cycled,
  lay,
  type Span,
  TURN,
  type Wiry,
} from '../../canvas';
import { INK, SLOT, type Slot } from '../../colour';
import { type Mount, MOUNTS } from '../config/mounts';
import { FIGURE_PLANS } from '../config/plans';
import type {
  Changed,
  Eyed,
  Facing,
  Growth,
  Plan,
  Pose,
} from '../model/growth';
import type { Part } from '../model/parts';
import { hollowed, outlined, rastered, shaded, type Shading } from './raster';
import { type Stroke, traced, wired } from './trace';

/** What it is to the player to meet a thing. */
export type Bearing = 'you' | 'harm' | 'want' | 'else';

/** A thing there are pictures of: `key` is its own among a machine's things, its dice and its place on the sheet. */
export type Subject = Changed & {
  key: number;
  plan: Figure;
  bearing: Bearing;
  /** What it sits in; null for what goes by itself. */
  mount: Mount | null;
};

type Telling = {
  /**
   * How a thing's bearing is seen: the player and what harms with a line of
   * its own ink round each, or, where there is but one colour, what is wanted
   * hollow and all else solid; by nothing but the rows of inks where dots are
   * too few.
   */
  tells: 'rims' | 'hollow' | 'none';
};

/** What all of one machine's pictures have in common; a line drawing is one only where it is large enough to be told from a blot. */
type Manner = Eyed &
  Telling &
  Wiry & {
    shading: Shading;
    /** What a line round every picture is of; null for none. */
    outline: Slot | null;
    /** How far a line drawing may stray from the thing: the more, the plainer. */
    stray: number;
  };

/** A machine's pictures of things, each drawn once. */
export type Sheet = Telling & {
  facing: (thing: Subject) => Facing;
  /** In dots, `span` large. */
  drawn: (thing: Subject, pose: Pose, span: Span) => Canvas;
  /** In lines, pointing right where it is to be turned. */
  lined: (thing: Subject, pose: Pose) => readonly Stroke[];
};

/** The ink of the line round a thing that has one of its own. */
const { rim: you, harm } = INK;
const RIMS: Partial<Record<Bearing, number>> = { you, harm };

/** How many dots each way a thing is before lines are drawn round it. */
const TRACED = 34;

/** How many dots each way a picture of one colour needs to be shaded. */
const SHADED = 20;

/** How many dots each way a line drawing needs. */
const WIRED = 11;

/** How large whoever sits in a mount is beside it, and in how few dots nobody is made out. */
const SEATED = 0.62;
const LEAST_SEATED = 7;

/** Eight ways of looking are as many as an eye of three dots shows. */
const EIGHTH = HEADINGS / 8;

/** What of a thing is turned the way it faces: what it sits in, where it does. */
const planOf = ({ plan, mount }: Subject): Plan =>
  mount === null ? FIGURE_PLANS[plan] : MOUNTS[mount];

/** The same pose for all that would look alike. */
const settled = (thing: Subject, { strides, faces }: Pose): Pose => {
  const { facing } = planOf(thing);
  const ways = {
    round: Math.round(faces) % HEADINGS,
    side: 0,
    front: (Math.round(faces / EIGHTH) * EIGHTH) % HEADINGS,
  };
  return { strides: cycled(strides, 4), faces: ways[facing] };
};
const keyOf = (
  { key, isChanged, bearing }: Subject,
  { strides, faces }: Pose,
): string =>
  `${String(key)}/${bearing}/${String(isChanged)}/${String(strides)}/${String(faces)}`;

export function sheetOf(manner: Manner, rolls: Rolls): Sheet {
  const { eyes, tells, shading, outline, stray, isWire } = manner;
  const pictures = new Map<string, Canvas>();
  const drawings = new Map<string, readonly Stroke[]>();

  const grown = (
    { grow }: Plan,
    { key, isChanged }: Subject,
    { strides, faces }: Pose,
  ): Part[] => {
    const growth: Growth = {
      ...rolls.under(String(key)),
      strides,
      faces,
      swaying: [0, 1, 0, -1][strides] ?? 0,
      look: [eastOf(faces), downOf(faces)],
      eyes,
      isChanged,
    };
    return grow(growth);
  };
  /** Puts whoever sits in a mount in the middle of its picture, upright however it is turned. */
  const seat = (canvas: Canvas, thing: Subject, pose: Pose): void => {
    const plan = FIGURE_PLANS[thing.plan];
    if (thing.mount === null || plan.facing === 'round') return;
    const wide = Math.round(canvas.wide * SEATED);
    const tall = Math.round(canvas.tall * SEATED);
    if (Math.min(wide, tall) < LEAST_SEATED) return;
    const drawing = { wide, tall, turn: 0, border: 1 };
    const sits = rastered(grown(plan, thing, pose), drawing);
    lay(canvas, outlined(sits, SLOT.dark), {
      x: (canvas.wide - wide) >> 1,
      y: (canvas.tall - tall) >> 1,
    });
  };
  const lined: Sheet['lined'] = (thing, asked) => {
    const pose = settled(thing, asked);
    const key = keyOf(thing, pose);
    const known = drawings.get(key);
    if (known !== undefined) return known;
    const drawing = traced(
      rastered(grown(planOf(thing), thing, pose), {
        wide: TRACED,
        tall: TRACED,
        turn: 0,
        border: 1,
      }),
      stray,
    );
    drawings.set(key, drawing);
    return drawing;
  };

  return {
    tells,
    facing: (thing) => planOf(thing).facing,
    drawn: (thing, asked, { wide, tall }) => {
      const pose = settled(thing, asked);
      const key = `${keyOf(thing, pose)}/${String(wide)}/${String(tall)}`;
      const known = pictures.get(key);
      if (known !== undefined) return known;
      const turns = planOf(thing).facing === 'round';
      const turn = turns ? (pose.faces / HEADINGS) * TURN : 0;
      if (isWire && Math.min(wide, tall) >= WIRED) {
        const wire = wired(lined(thing, pose), { wide, tall }, turn);
        pictures.set(key, wire);
        return wire;
      }
      const least = Math.min(wide, tall);
      const rim =
        tells === 'rims' && least >= 9
          ? (RIMS[thing.bearing] ?? outline)
          : outline;
      const plain = rastered(grown(planOf(thing), thing, pose), {
        wide,
        tall,
        turn,
        border: rim === null || least < 9 ? 0 : 1,
      });
      seat(plain, thing, pose);
      // A screen of dots over so few of them would eat the picture.
      const isCoarse = tells === 'hollow' && least < SHADED;
      const lit = isCoarse ? plain : shaded(plain, shading);
      const isHollow =
        tells === 'hollow' && thing.bearing === 'want' && least >= 7;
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
