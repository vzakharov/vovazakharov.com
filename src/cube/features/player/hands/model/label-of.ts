import type { Label } from '@/cube/shared/matchbox-label';
import { labels, WELCOME } from '@/cube/entities/label';
import { planted, roomAt } from '@/cube/entities/world';

const rolled = labels(planted.seed);
const known = new Map<string, Label>();

/** The label of the matchbox found in the room of `key`. */
export function labelOf(key: string): Label {
  const { n, x, y } = roomAt(key);
  const label = known.get(key) ?? rolled(n, x, y);
  known.set(key, label);
  return label;
}

/**
 * Has the matchbox found in the room of `key` be the one players are welcomed
 * with. Which room that is takes hashing, which `labelOf` cannot wait for, so
 * whoever works it out says so here before a room is drawn.
 */
export const labelWelcome = (key: string): void => {
  known.set(key, WELCOME);
};
