import { rollsOf } from '@/arcade/shared/rolls';
import {
  completeScript,
  type Designed,
  designsOf,
  everyAct,
  readScript,
  type Words,
  wordsOf,
} from '@/arcade/entities/game';

/** What the machine of `number` says of one of its acts. */
const sayingOf = ({ design }: Designed, number: string): Words =>
  wordsOf({ design, rolls: rollsOf(number).under('words') });

/** What the machine of `number` says of each of its acts and of what is behind their doors, in the order of `everyAct`. */
export const sayingsOf = (
  designs: readonly Designed[],
  number: string,
): Words[] => everyAct(designs).map((one) => sayingOf(one, number));

/** The title of the game `text` says, as its machine has it; null where it says none. It takes a frame or so to find. */
export function titleSaid(text: string): string | null {
  const reading = readScript(text);
  const script = completeScript(reading);
  if (reading.unknown.length > 0 || 'gene' in script) return null;
  const [first] = designsOf(script) ?? [];
  return first === undefined ? null : sayingOf(first, reading.number).title;
}
