import type { Room } from '@/cube/entities/world';

import { beforeDrawing } from '../../seeking';
import { carriedTo } from './rising';
import type { Start } from './start';

/** A walk that starts in the restroom `room`, before the place there for a drawing. */
export const inStall = (room: Room): Start => ({
  ...carriedTo(room),
  pose: beforeDrawing(room),
});
