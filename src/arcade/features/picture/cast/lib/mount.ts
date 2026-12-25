import type { Control, Design, KindId } from '@/arcade/entities/game';
import { YOU } from '@/arcade/entities/game';

import type { Mount } from '../../sprites';

/** What whoever is turned by the stick sits in. */
const MOUNTS: Partial<Record<Control, Mount>> = {
  car: 'kart',
  ship: 'craft',
  turret: 'gun',
};

/** What one of a kind sits in, as the player does and whoever vies with them; null for all else. */
export function mountOf({ kinds, control }: Design, id: KindId): Mount | null {
  const kind = kinds[id];
  const isAlike =
    id === YOU || (kind?.form === 'body' && kind.drive.do === 'vie');
  return (isAlike ? MOUNTS[control] : null) ?? null;
}
