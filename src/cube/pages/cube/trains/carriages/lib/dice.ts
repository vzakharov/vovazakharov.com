/**
 * What a line's trains are dyed and fitted with. Colours are mixed rather than
 * picked from a list, so that two lines side by side seldom match.
 */
import { pathHash, roll, type Rolled, rollWith } from '@/dice/shared/roll';

import { hsl, toHex } from '@/cube/shared/lib/colour';
import type { TrainLook } from '@/cube/entities/world';

const unit = roll.uniform(0, 1);

const Rolls = roll.struct({
  train: roll.struct({
    /** The hue of its body, of what is bright about it, and how each is mixed. */
    hue: unit,
    rich: unit,
    dark: unit,
    bright: unit,
    /** How its pale parts go with its body. */
    pale: roll.pick(4),
    /** The colour of its lamps, and of what it throws ahead. */
    lamps: roll.pick(6),
    beams: roll.pick(4),
    /** What it has a few kinds of: lamps on its face, metal, woods, panes. */
    face: roll.pick(4),
    metal: roll.pick(3),
    wood: roll.pick(4),
    panes: roll.pick(2),
    /** How bent its corners are, and its windows'. */
    nose: unit,
    bend: roll.pick(3),
    /** Where its bands meet, or how close its ribs are. */
    waist: unit,
  }),
});

/** A light's colour, as linear light. */
export type Rgb = readonly [red: number, green: number, blue: number];

export type TrainDice = Rolled<typeof Rolls>['train'];

export const trainDiceOf = ({ looksBy }: TrainLook): TrainDice =>
  rollWith(Rolls, pathHash(String(looksBy))).train;

/** One of `all` by a die that may have more sides. */
export function oneOf<T>(all: readonly [T, ...T[]], die: number): T {
  return all[die % all.length] ?? all[0];
}

/** A body's colour: rich and dark, of any hue, muddy greens and browns darker than the rest. */
export const deepDye = ({ hue, rich, dark }: TrainDice): number =>
  toHex(hsl(hue * 360, 0.45 + 0.35 * rich, 0.17 + 0.16 * dark));

/** What goes with `deepDye`: cream, a grey with a little of the hue in it, the hue itself paled, or the one across from it. */
export function paleDye({ hue, rich, dark, pale }: TrainDice): number {
  const light = 0.62 + 0.1 * dark;
  const kinds = [
    [42 + 10 * rich, 0.36, light],
    [hue * 360, 0.07, light],
    [hue * 360, 0.28, light + 0.04],
    [(hue * 360 + 180) % 360, 0.24, light],
  ] as const;
  const [turn, much, lit] = kinds[pale] ?? kinds[0];
  return toHex(hsl(turn, much, lit));
}

/** What is meant to be seen: a stripe, a seat, a lampshade. */
export const brightDye = ({ bright, rich }: TrainDice): number =>
  toHex(hsl(bright * 360, 0.72 + 0.2 * rich, 0.4));

/** `dye` as it is where less light is thrown back: `share` of it. */
export function darker(dye: number, share: number): number {
  const part = (shift: number): number =>
    Math.round(((dye >> shift) & 0xff) * share) << shift;
  return part(16) | part(8) | part(0);
}

/** Brass, chrome, and copper gone dark. */
export const metalDye = ({ metal }: TrainDice): number =>
  oneOf([0xca_a4_61, 0xc8_c9_c8, 0xa8_76_54], metal);

/** Varnished wood: red, honey, walnut, near black. */
export const woodDye = ({ wood }: TrainDice): number =>
  oneOf([0x7b_4f_30, 0x9c_72_42, 0x5e_40_2c, 0x45_2a_20], wood);

/** The light of a carriage's lamps, as linear light: gold, straw, white, blue, green and a tired pink. */
export const lampLight = ({ lamps }: TrainDice): Rgb =>
  oneOf(
    [
      [1, 0.6, 0.28],
      [1, 0.78, 0.5],
      [1, 1.04, 0.94],
      [0.84, 1, 1.14],
      [0.74, 1.05, 0.8],
      [1.05, 0.74, 0.72],
    ],
    lamps,
  );

/** What its headlamps throw: gold, straw, white or a hard blue. */
export const beamLight = ({ beams }: TrainDice): Rgb =>
  oneOf(
    [
      [1, 0.72, 0.42],
      [1, 0.86, 0.62],
      [0.96, 1, 1],
      [0.82, 0.95, 1.16],
    ],
    beams,
  );
