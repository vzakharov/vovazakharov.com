import type { Rolls } from '@/arcade/shared/rolls';

import type { Design } from '../../../design';
import { fill, type Slots } from '../../speech';
import {
  GOOD_TITLE,
  KNOWN_TITLES,
  LONGEST_TITLE,
  MANNERS,
  TEMPERS,
  TITLES,
  TITLES_BY_AIM,
  TRIMMED,
} from '../config/titles';

/** Where a title has a bare name in it, which can be told more of. */
const NAMED = /{[FKY]\.(?:one|many)}/;

/** How many titles are thought of before one is settled on. */
const THOUGHT = 10;

/** Whether `pattern` would set one thing against itself. */
const repeats = (pattern: string, slots: Slots): boolean =>
  pattern.includes('{K') &&
  pattern.includes('{F') &&
  fill('{K.one}', slots, 'plain') === fill('{F.one}', slots, 'plain');

function thoughtOf({ aim, control }: Design, slots: Slots, rolls: Rolls) {
  const pattern = rolls.happens('aim', 0.35)
    ? rolls.among('by-aim', TITLES_BY_AIM[aim.want])
    : rolls.weighed(
        'pattern',
        TITLES.filter(([title]) => !repeats(title, slots)),
      );
  const isDescribed = pattern.includes('{A}');
  const A =
    isDescribed && rolls.happens('manner', 0.5)
      ? rolls.among('how', MANNERS[control])
      : rolls.among('temper', TEMPERS);
  const isMore = !isDescribed && rolls.happens('more', 0.6);
  const title = fill(
    isMore ? pattern.replace(NAMED, '{A} $&') : pattern,
    { ...slots, A },
    'plain',
  );
  return fill(rolls.weighed('trim', TRIMMED), { title }, 'plain');
}

/** The first title thought of that has room on the marquee and that no known machine has. */
export function titleOf(design: Design, slots: Slots, rolls: Rolls): string {
  const thought = Array.from({ length: THOUGHT }, (_, nth) =>
    thoughtOf(design, slots, rolls.under(String(nth))),
  ).filter((title) => !KNOWN_TITLES.has(title));
  // One of the first few that is short, and failing that the shortest there is.
  const title =
    thought.slice(0, 3).find(({ length }) => length <= GOOD_TITLE) ??
    thought.find(({ length }) => length <= LONGEST_TITLE) ??
    thought.toSorted((one, other) => one.length - other.length)[0];
  if (title === undefined) throw new Error('Every title was taken');
  return title;
}
