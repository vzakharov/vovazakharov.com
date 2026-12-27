import { scaled } from '@/gpu/shared/view';

import type { Find } from './find';
import { MATCH } from './match';
import { MATCHBOX } from './matchbox';
import type { LyingPen } from './pen';
import { PEN_SHAPES } from './pen-build';
import type { ThingAt } from './pose';
import { forward, plus, UP } from './quad';
import { type LooseSheet, SHEET_SIZE } from './sheet';

/** Whatever lies in a room for the taking, `as` what it is. */
export type Takeable = Find | LyingPen | LooseSheet;

const THICK = {
  matchbox: MATCHBOX.tall,
  matches: MATCH.head,
  'haunted-sheet': SHEET_SIZE.thick,
} as const;

/** Whether `thing` has a part that is drawn out and put back: a matchbox's tray, or a pen's cap. */
export const isOpenable = (thing: Takeable): boolean =>
  thing.as === 'matchbox' ||
  (thing.as === 'pen' && PEN_SHAPES[thing.kind].capFrom !== null);

/** `thing` where it lies, face up. */
export const lyingAt = (thing: Takeable): ThingAt => ({
  centred: plus(
    thing.at,
    scaled(
      UP,
      (thing.as === 'pen' ? PEN_SHAPES[thing.kind].wide : THICK[thing.as]) / 2,
    ),
  ),
  lengthwise: forward(thing.yaw),
  faceward: UP,
});
