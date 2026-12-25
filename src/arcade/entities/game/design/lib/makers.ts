import type { Laws } from '../model/design';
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
