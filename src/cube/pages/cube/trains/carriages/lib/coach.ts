/** A line's carriages, whichever kind its trains are. */
import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { type TrainLook, TRAINS } from '@/cube/entities/world';

import { trainDiceOf } from './dice';
import type { Fitted, Fitting } from './fitted';
import { officeRoom } from './office';
import { oldStock } from './old';
import { bareSteel } from './steel';
import { shopWindow } from './window';

const FITTING_BY_KIND: Record<TrainLook['kind'], Fitting> = {
  old: oldStock,
  steel: bareSteel,
  window: shopWindow,
  office: officeRoom,
};

/** How a line's carriages are built and what shines on them. */
export const coachOf = (look: TrainLook): Fitted =>
  FITTING_BY_KIND[look.kind](
    trainDiceOf(look),
    TRAINS[look.kind].doorWide * ROOM_METRES,
  );
