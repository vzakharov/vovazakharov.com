import type { Ranged } from '@/kernel/shared/typings';

import { lerp, smoothstep } from '@/scene/shared/lib/ease';

import { type Dice, rollsUnder, span, wholeBetween } from '../../speaking';
import { folds, type Strain, wander } from '../../straining';

/** A time another pair of folds sounds in a throat beside its own, from one second to another. */
type Spell = Ranged & {
  /** The semitones it parts from the throat's own note by, down or up. */
  parts: number;
  /** The seconds it takes to part by them, and to come back to the note after. */
  parting: number;
  /** How wild it is, as a share of how wild the throat's own folds are. */
  wildness: number;
};

/** The share of heaves others sound in, and the most of them that do at once. */
const COME = 0.5;
const MOST = 4;

/** The spells there are in `heaves`: none in most of the time they take. */
export const spellsOf = (dice: Dice, heaves: readonly Ranged[]): Spell[] =>
  heaves.flatMap(({ from, to }, nth) => {
    const own = rollsUnder(dice, `others/${String(nth)}`);
    if (own('come') >= COME) return [];
    const begins = lerp(from, to, span(0.05, 0.45, own('from')));
    const count = wholeBetween(1, MOST, own('count'));
    return Array.from({ length: count }, (_, each) => {
      const its = rollsUnder(own, String(each));
      const joins = lerp(begins, to, span(0, 0.3, its('late')));
      const down = its('down') < 0.6 ? -1 : 1;
      return {
        from: joins,
        to: lerp(joins, to, span(0.55, 1, its('lasts'))),
        parts: down * (0.4 + 11 * its('parts') ** 1.7),
        parting: span(0.15, 0.7, its('parting')),
        wildness: span(0.2, 1, its('wildness')),
      };
    });
  });

/** The seconds one takes to come in, and to go. */
const COMES = 0.06;
const GOES = 0.16;

/** 0 outside a spell and 1 inside it, coming up to that over `comes` seconds and going back down over `goes`. */
const inside = (
  { from, to }: Ranged,
  t: number,
  [comes, goes]: readonly [number, number],
): number =>
  smoothstep(from, from + comes, t) * (1 - smoothstep(to - goes, to, t));

/**
 * The other folds of a throat, each sounding in its one of `spells`: it comes in
 * on the note the throat's own hold, and comes apart from it, so that one voice
 * turns out to be several.
 */
export function othersIn(
  spells: readonly Spell[],
  rate: number,
  random: () => number,
) {
  const others = spells.map((spell) => ({
    spell,
    folded: folds(rate, random),
    strays: wander(2.5, random),
    loud: 0,
    times: 1,
  }));
  let sounding: typeof others = [];
  return {
    /** Sets them as they are at `t`, `seconds` on from the last time. */
    steer: (t: number, seconds: number): void => {
      for (const other of others) {
        const { parts, parting } = other.spell;
        const apart = inside(other.spell, t, [parting, parting]);
        const semitones = parts * apart + 0.5 * apart * other.strays(seconds);
        other.times = 2 ** (semitones / 12);
        other.loud = inside(other.spell, t, [COMES, GOES]);
      }
      sounding = others.filter(({ loud }) => loud > 0);
    },
    /** `flesh`, which the throat's own folds make under `strain`, with theirs. */
    with: (flesh: number, strain: Strain): number => {
      let sum = flesh;
      let power = 1;
      for (const { spell, folded, loud, times } of sounding) {
        const beating = strain.beating * times;
        const wild = strain.wild * spell.wildness;
        sum += loud * folded({ ...strain, beating, wild });
        power += loud * loud;
      }
      return sum / Math.sqrt(power);
    },
  };
}
