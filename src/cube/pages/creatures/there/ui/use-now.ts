import { SECOND_MS } from '@/cube/shared/lib/clock';
import { useEachSecond } from '@/cube/shared/lib/each-second';

const thisSecond = (): number => Math.floor(Date.now() / SECOND_MS) * SECOND_MS;

/** The second it is, in milliseconds since the epoch; null in the static HTML, which knows no time. */
export const useNow = (): number | null =>
  useEachSecond<number | null>(thisSecond, null);
