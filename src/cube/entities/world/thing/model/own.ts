import type { CarriedPen, Sheet } from '@/cube/shared/backend-protocol';

import { type Lying, roomAt } from '../../room';
import type { LyingPen } from './pen';
import type { LooseSheet, SheetCut } from './sheet';

/** Where a player's own thing from the room of key `room` is, out of their pocket: it lies nowhere. */
const lyingNowhere = (room: string): Lying => ({
  room: roomAt(room),
  at: [0, 0, 0],
  yaw: 0,
});

/** A player's own `sheet`, out of their pocket: a whole one, if not `cut`. */
export const ownSheet = (
  { room, beat }: Sheet,
  cut?: SheetCut,
): LooseSheet => ({
  ...lyingNowhere(room),
  as: 'haunted-sheet',
  beat,
  ...(cut && { cut }),
});

/** A pen a player carries, out of their pocket. */
export const ownPen = ({ room, kind, ink }: CarriedPen): LyingPen => ({
  ...lyingNowhere(room),
  as: 'pen',
  kind,
  ink,
});
