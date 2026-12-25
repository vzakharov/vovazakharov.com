import { rollsOf } from '@/arcade/shared/rolls';
import {
  type Designed,
  everyAct,
  type Words,
  wordsOf,
} from '@/arcade/entities/game';

/** What the machine of `number` says of each of its acts and of what is behind their doors, in the order of `everyAct`. */
export const sayingsOf = (
  designs: readonly Designed[],
  number: string,
): Words[] =>
  everyAct(designs).map(({ design }) =>
    wordsOf({ design, rolls: rollsOf(number).under('words') }),
  );
