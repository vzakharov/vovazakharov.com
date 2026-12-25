import type { CarriedPen, Sheet } from '@/cube/shared/backend-protocol';

import type { LyingPen } from './pen';
import type { Lying } from './pose';
import { roomAt } from './room';
import type { LooseSheet } from './sheet';

/** Where a player's own thing from the room of key `room` is, out of their pocket: it lies nowhere. */
const lyingNowhere = (room: string): Lying => ({
  room: roomAt(room),
  at: [0, 0, 0],
  yaw: 0,
});

/** A player's own `sheet`, out of their pocket. */
export const ownSheet = ({ room, beat }: Sheet): LooseSheet => ({
  ...lyingNowhere(room),
  as: 'haunted-sheet',
  beat,
});

/** A pen a player carries, out of their pocket. */
export const ownPen = ({ room, kind, ink }: CarriedPen): LyingPen => ({
  ...lyingNowhere(room),
  as: 'pen',
  kind,
  ink,
});
