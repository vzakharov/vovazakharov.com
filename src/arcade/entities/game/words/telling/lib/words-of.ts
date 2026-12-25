import type { Rolls } from '@/arcade/shared/rolls';

import type { Design } from '../../../design';
import { cardOf } from '../../card';
import { castOf } from '../../casting';
import { glassOf } from '../../glass';
import type { Words } from '../model/words';

type WordsOfParams = { design: Design; rolls: Rolls };

/** Finds a design the world it could be of, and has the machine tell of it. */
export function wordsOf({ design, rolls }: WordsOfParams): Words {
  const cast = castOf(design, rolls.under('cast'));
  return {
    ...glassOf(design, cast, rolls.under('glass')),
    names: cast.subjects.map(({ one, many, figure }) => ({
      one,
      many,
      figure,
    })),
    card: cardOf(design, cast),
  };
}
