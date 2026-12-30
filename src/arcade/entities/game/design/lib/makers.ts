import type { Span } from '@/arcade/shared/glass';

import type { Control, Design, Laws } from '../model/design';
import {
  type Being,
  type Body,
  NOTHING,
  type Stock,
  type Tile,
} from '../model/kinds';

/** `count` of a kind, scattered and never replaced unless `rest` says otherwise. */
export const stockOf = (count: number, rest: Partial<Stock> = {}): Stock => ({
  count,
  more: 0,
  place: 'scattered',
  again: 0,
  ...rest,
});

/** A light body that keeps still, but for what `rest` says of it. */
export const bodyOf = (rest: Being & Partial<Body>): Body => ({
  form: 'body',
  drive: { do: 'still' },
  gait: 'free',
  speed: 4,
  halfWidth: 0.4,
  heavy: false,
  ghostly: false,
  fuse: 0,
  hued: false,
  brittle: false,
  ...rest,
});

/** A tile that lies there and can be walked over, but for what `rest` says of it. */
export const tileOf = (rest: Being & Partial<Tile>): Tile => ({
  form: 'tile',
  solid: false,
  falls: false,
  shoved: false,
  dug: false,
  ...rest,
});

/** The most cells along a side of a board that a glass shows the whole of. */
const SHOWN_WHOLE = 32;

/** Whether a board has cells enough for more than usual to be laid on it. The rules go by this, so that another measure would give other games. */
export const isVast = ({ wide, tall }: Span): boolean =>
  wide * tall > SHOWN_WHOLE ** 2;

/** Whether whoever is on a board sees only what is about them: on any vast one, and on one long and thin, which shown whole would be a strip. */
export const isSeenInPart = ({ wide, tall }: Span): boolean =>
  Math.max(wide, tall) > SHOWN_WHOLE;

/** How many bodies there are in the order that the aim is; 1 where it is none. */
export const orderedIn = ({ aim, kinds }: Design): number =>
  aim.want === 'order' ? Math.max(1, kinds[aim.of]?.stock.count ?? 1) : 1;

/** How many times round the bodies of an order the player goes. */
export const lapsOf = (design: Design): number =>
  design.aim.want === 'order'
    ? Math.ceil(design.aim.count / orderedIn(design))
    : 1;

/** Whether the stick turns whoever is steered to their own left and right. */
export const turnsItself = (control: Control): boolean =>
  control === 'ship' || control === 'turret' || control === 'car';

/** A walled place where nothing out of the ordinary holds. */
export const PLAIN_LAWS: Laws = {
  edges: 'wall',
  pull: 'none',
  turnsEvery: 0,
  time: 'flows',
  litWithin: 0,
  trail: NOTHING,
  tailLength: 0,
  closesEvery: 0,
  fills: NOTHING,
};
