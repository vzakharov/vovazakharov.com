import type { WithScore } from '@/arcade/shared/scores';
import type { Lasting, Replayable } from '@/arcade/entities/game';

/** A play at an arcade machine, as much of it as the world is to know. */
export type Playing = Replayable & {
  ticks: Lasting['ticks'];
  isLost: Lasting['isLost'];
  standing: () => WithScore;
};
