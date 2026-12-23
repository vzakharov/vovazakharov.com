import type { Label } from '@/cube/shared/matchbox-label';
import { labels } from '@/cube/entities/label';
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
