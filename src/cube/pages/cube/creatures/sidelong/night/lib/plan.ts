import { pick } from '@/kernel/shared/lib/collections';

import { lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, type Rolled, rollWith } from '@/dice/shared/roll';

import type { OfNight, Setting } from '@/cube/entities/world';

import type { Wanting } from '../../../roam';
import type { Doing } from '../../acts';
import type { Perch } from '../../surfaces';
import { type Chance, PLACING } from './places';

/** Something it means to do in a room, and where. */
export type Deed = Wanting & { doing: Doing; where: Perch; luck: number };

/** The seconds each doing takes at the least, how many more it may, and how much it is drawn to it. */
const LASTING: Readonly<
  Record<Doing, readonly [least: number, more: number, drawn: number]>
> = {
  gaze: [18, 22, 3],
  tap: [14, 12, 1],
  doze: [20, 20, 1.5],
  drowse: [22, 24, 1.5],
  mirror: [34, 20, 1],
  'shut-door': [26, 10, 1.5],
  mop: [28, 18, 2],
  knot: [22, 12, 1.5],
  undo: [26, 0, 0],
  admire: [44, 0, 0],
  retie: [18, 0, 0],
};

/** What it does of its own accord anywhere, and once it has stood its head up it leaves the knot alone. */
const OF_ITS_OWN = [
  'gaze',
  'tap',
  'doze',
  'drowse',
  'mirror',
  'shut-door',
  'mop',
  'knot',
] as const satisfies readonly Doing[];

const Rolls = roll.over(
  roll.key({ night: roll.int, nthStay: roll.int, nth: roll.int }),
  roll.struct({
    kind: roll.uniform(0, 1),
    lasts: roll.uniform(0, 1),
    luck: roll.uniform(0, 1),
    part: roll.over(roll.key({ i: roll.int }), roll.uniform(0, 1)),
  }),
);

const rolls = rollWith(Rolls, (path) =>
  pathHash('0')(`cube/creatures/sidelong/deed/${path}`),
);

type Chances = ReturnType<Rolled<typeof Rolls>['at']>;

/** Told of which of a night's stays it is. */
export type OfDeeds = OfNight & { nthStay: number };

export const chancesOf = (of: OfDeeds, nth: number): Chances =>
  rolls.at({ ...of, nth });

const chanceBy =
  ({ part }: Chances): Chance =>
  (nth) =>
    part.at({ i: nth });

/** `doing` in the room that is, by its `chances`; null where there is no place for it. */
export function deedOf(
  doing: Doing,
  setting: Setting,
  chances: Chances,
): Deed | null {
  const [least, more] = LASTING[doing];
  const where = PLACING[doing](setting, chanceBy(chances));
  return (
    where && {
      doing,
      where,
      wants: lerp(least, least + more, chances.lasts),
      ...pick(chances, 'luck'),
    }
  );
}

/** What it turns to next in a room, by its `chances`, never what it has just done; null where there is nothing for it there at all. */
export function nextDeed(
  last: Doing | null,
  setting: Setting,
  chances: Chances,
): Deed | null {
  let left = OF_ITS_OWN.filter((doing) => doing !== last);
  while (left.length > 0) {
    const all = left.reduce((sum, doing) => sum + LASTING[doing][2], 0);
    let drawn = chances.kind * all;
    const doing =
      left.find((one) => {
        drawn -= LASTING[one][2];
        return drawn < 0;
      }) ?? left[0];
    if (doing === undefined) return null;
    const deed = deedOf(doing, setting, chances);
    if (deed !== null) return deed;
    left = left.filter((one) => one !== doing);
  }
  return null;
}

/** The hour of its night: the knot comes undone, and it carries its head upright to the mirrors, and there puts it away again. */
export function standingUp(setting: Setting, chances: Chances): Deed[] {
  const deeds = (['undo', 'admire'] as const).flatMap(
    (doing) => deedOf(doing, setting, chances) ?? [],
  );
  const [undo, admire] = deeds;
  if (undo === undefined) return [];
  const [least] = LASTING.retie;
  return [...deeds, { ...(admire ?? undo), doing: 'retie', wants: least }];
}
