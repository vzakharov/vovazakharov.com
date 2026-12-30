import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Stay } from '@/cube/features/creatures';

import type { NumberName } from '../../numbers';

/** What is danced wherever there is a floor to dance on, and what it takes a restroom for. */
const ANYWHERE = ['lesson', 'chase', 'sulk', 'overhead'] as const;
const IN_RESTROOMS = [...ANYWHERE, 'shutIn', 'mirrors'] as const;

const rolls = rollWith(
  roll.over(
    roll.key({ night: roll.int, stay: roll.int }),
    roll.struct({
      once: roll.uniform(0, 1),
      order: roll.over(roll.key({ nth: roll.int }), roll.uniform(0, 1)),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/dancing-one/programme/${path}`),
);

/** `names` in an order rolled for a stay. */
const shuffled = (
  names: readonly NumberName[],
  night: number,
  stay: number,
): NumberName[] =>
  names
    .map((name, nth) => ({
      name,
      at: rolls.at({ night, stay }).order.at({ nth }),
    }))
    .toSorted((a, b) => a.at - b.at)
    .map(({ name }) => name);

/** What they would dance in each of a night's `stays`, whatever comes first most of all: none where they only pass through, and never as the first of one what the last ended with. */
export function programme(
  night: number,
  stays: readonly Stay[],
): NumberName[][] {
  const errands = stays.flatMap(({ isErrand }, nth) => (isErrand ? [nth] : []));
  const { once } = rolls.at({ night, stay: 0 });
  // Not before they have been out, where they go out at all.
  const late = errands.length > 1 ? errands.slice(1) : errands;
  const oncesAt = late[Math.floor(once * late.length)];
  const cycle = shuffled(ANYWHERE, night, -1);
  const firstOf = (stay: number | undefined): NumberName | null => {
    if (stay === undefined) return null;
    if (stay === 0) return 'shutIn';
    if (stay === oncesAt) return 'asOne';
    return cycle[errands.indexOf(stay) % cycle.length] ?? 'lesson';
  };
  return stays.map(({ isErrand, isRestroom }, stay) => {
    const first = isErrand ? firstOf(stay) : null;
    if (first === null) return [];
    const next = firstOf(errands[errands.indexOf(stay) + 1]);
    const rest = shuffled(
      isRestroom ? IN_RESTROOMS : ANYWHERE,
      night,
      stay,
    ).filter((name) => name !== first && name !== next);
    // A whole night of one stay has the one that comes once in it too.
    const alsoOnce = stay === 0 && oncesAt === 0 ? (['asOne'] as const) : [];
    return [first, ...alsoOnce, ...rest];
  });
}
