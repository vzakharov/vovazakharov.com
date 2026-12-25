import { type Rolls, rollsOf } from '@/arcade/shared/rolls';

import type { Design } from '../../design';
import { compile, type Genome } from '../../grammar';
import { type Act, diceInside, diceOfAct, type Script } from './script';

/** An act's design, and that of what is behind its doors. */
export type Designed = {
  genome: Genome;
  design: Design;
  inside: Designed | null;
};

/** `design` as it is played behind a door: whoever loses their one life is put back out. */
export const behindDoor = (design: Design): Design => ({ ...design, lives: 1 });

/** How many doors `design` has to be gone through to win it. */
export function doorsOf({ kinds, rules, aim }: Design): number {
  if (aim.want === 'tally') return aim.count;
  const doors = rules.filter(({ does }) =>
    does.some((effect) => effect.do === 'enter'),
  );
  return doors.reduce((sum, { b }) => sum + (kinds[b]?.stock.count ?? 0), 0);
}

function designed({ genome, heat, inside }: Act, dice: Rolls): Designed | null {
  const design = compile(genome, dice, heat);
  if (design === null) return null;
  if (inside === null) return { genome, design, inside: null };
  const behind = designed(inside, diceInside(dice));
  if (behind === null) return null;
  const once = behindDoor(behind.design);
  return { genome, design, inside: { ...behind, design: once } };
}

/** The designs of a script's acts, in turn; null where one's genes make no game together. */
export function designsOf({
  number,
  acts,
}: Script): readonly Designed[] | null {
  const dice = rollsOf(number);
  const all = acts.map((act, nth) => designed(act, diceOfAct(dice, nth)));
  return all.includes(null) ? null : all.filter((one) => one !== null);
}

/** Every one of `acts` and of what is behind their doors, in the order a script has them. */
export const everyAct = <One extends { inside: One | null }>(
  acts: readonly One[],
): One[] =>
  acts.flatMap((act) => [
    act,
    ...(act.inside === null ? [] : everyAct([act.inside])),
  ]);
