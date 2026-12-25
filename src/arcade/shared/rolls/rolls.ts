import { pathHash, roll, rollWith } from '@/dice/shared/roll';

/**
 * A machine's dice, thrown by name: `rollWith` a leaf at a time, since what is
 * thrown next depends on what came up, which no one schema can say. A name
 * thrown twice comes up the same, and a new name moves none of the others.
 */
export type Rolls = {
  /** On [0, 1). */
  share: (name: string) => number;
  /** From `least` to `most`, both among them, whole numbers all. */
  whole: (name: string, least: number, most: number) => number;
  /** Whether it comes up within `chance`. */
  happens: (name: string, chance: number) => boolean;
  /** One of `values`, each as likely; throws where there are none. */
  among: <T>(name: string, values: readonly T[]) => T;
  /** One of `values` by weight, each beside its own; throws where none weighs a thing. */
  weighed: <T>(name: string, values: ReadonlyArray<readonly [T, number]>) => T;
  /** `values` in an order of their own. */
  shuffled: <T>(name: string, values: readonly T[]) => T[];
  /** The dice of a part of it, whose names are its own. */
  under: (name: string) => Rolls;
};

function rollsAt(source: (path: string) => number, at: string): Rolls {
  const share = (name: string): number =>
    rollWith(roll.uniform(0, 1), () => source(at + name));
  const whole = (name: string, least: number, most: number): number =>
    least + rollWith(roll.pick(most - least + 1), () => source(at + name));
  return {
    share,
    whole,
    happens: (name, chance) => share(name) < chance,
    among: (name, values) => {
      const value =
        values.length === 0
          ? undefined
          : values[whole(name, 0, values.length - 1)];
      if (value === undefined) {
        throw new Error(`Nothing to choose: ${at}${name}`);
      }
      return value;
    },
    weighed: (name, values) => {
      const all = values.reduce((sum, [, weight]) => sum + weight, 0);
      let left = share(name) * all;
      for (const [value, weight] of values) {
        left -= weight;
        if (left < 0) return value;
      }
      throw new Error(`Nothing to choose: ${at}${name}`);
    },
    shuffled: (name, values) =>
      values
        .map((value, nth) => [value, share(`${name}/${String(nth)}`)] as const)
        .toSorted(([, one], [, other]) => one - other)
        .map(([value]) => value),
    under: (name) => rollsAt(source, `${at}${name}/`),
  };
}

/** The dice of the machine whose number is `number`, a whole number's decimal digits. */
export const rollsOf = (number: string): Rolls => rollsAt(pathHash(number), '');
