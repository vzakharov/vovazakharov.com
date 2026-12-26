import type { RolledDesign } from '../../../design';
import { cardOf } from '../../card';
import { castOf } from '../../casting';
import { glassOf } from '../../legend';
import { VOICES } from '../../speech';
import type { Words } from '../model/words';

/** Finds a design the world it could be of, and has the machine tell of it in an English of its own. */
export function wordsOf({ design, rolls }: RolledDesign): Words {
  const cast = castOf(design, rolls.under('cast'));
  const voice = rolls.weighed('voice', VOICES);
  return {
    ...glassOf(design, cast, { english: voice, rolls: rolls.under('glass') }),
    names: cast.subjects.map(({ one, many, figure }) => ({
      one,
      many,
      figure,
    })),
    card: cardOf(design, cast, { english: voice, rolls: rolls.under('card') }),
  };
}
