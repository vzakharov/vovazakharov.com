import { pick } from '@/kernel/shared/lib/collections';

import type { Lots } from '@/cube/entities/world';
import { world } from '@/cube/widgets/session';

/** Who has bought which room, as the world has told this page. */
export const lots = (): Lots => ({
  ...pick(world.altered(), 'sold'),
  viewer: world.told().player,
});
