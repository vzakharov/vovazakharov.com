import type { Rolls } from '@/arcade/shared/rolls';

import type { Design } from '../../../design';
import { cardOf } from '../../card';
import { castOf } from '../../casting';
import { glassOf } from '../../glass';
import { VOICES } from '../../speech';
import type { Words } from '../model/words';

type WordsOfParams = { design: Design; rolls: Rolls };

/** Finds a design the world it could be of, and has the machine tell of it in an English of its own. */
export function wordsOf({ design, rolls }: WordsOfParams): Words {
  const cast = castOf(design, rolls.under('cast'));
  const voice = rolls.weighed('voice', VOICES);
  return {
    ...glassOf(design, cast, { voice, rolls: rolls.under('glass') }),
    names: cast.subjects.map(({ one, many, figure }) => ({
      one,
      many,
      figure,
    })),
    card: cardOf(design, cast, { voice, rolls: rolls.under('card') }),
  };
}
