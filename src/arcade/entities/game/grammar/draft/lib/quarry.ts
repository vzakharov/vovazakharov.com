import type { Rolls } from '@/arcade/shared/rolls';

import {
  type KindId,
  type Place,
  type Stock,
  stockOf,
  TICKS,
  type Tile,
  tileOf,
} from '../../../design';
import { add, addBody, type Draft, leads, type Outcome, pace } from './draft';

const CROWDED = [
  ['lattice', 3],
  ['everywhere', 1.5],
  ['scattered', 3],
  ['clump', 1],
  ['ranks', 2],
] as const satisfies ReadonlyArray<readonly [Place, number]>;

export const asks = (draft: Draft, change: Outcome): void => {
  draft.need = { need: 'change', why: 'aim', ...change };
};

/** A tile the aim is about, thick on the floor or here and there. */
export function quarryTiles(draft: Draft, rolls: Rolls, stock?: Stock): KindId {
  const place = rolls.weighed('place', CROWDED);
  const count = rolls.whole('count', 10, 24);
  const quarry = add(
    draft,
    tileOf({ role: 'quarry', stock: stock ?? stockOf(count, { place }) }),
  );
  draft.quarry.push(quarry);
  return quarry;
}

export function quarryBodies(
  draft: Draft,
  rolls: Rolls,
  count: number,
  rest: Partial<Stock> = {},
): KindId {
  const quarry = addBody(draft, {
    role: 'quarry',
    speed: pace(draft, 2.5 + 2.5 * rolls.share('speed')),
    halfWidth: 0.4,
    stock: stockOf(count, { place: 'far', ...rest }),
  });
  draft.quarry.push(quarry);
  return quarry;
}

export const changedTile = (draft: Draft): KindId => {
  const changed = add(draft, tileOf({ role: 'changed', stock: stockOf(0) }));
  draft.changed = changed;
  return changed;
};

/** A tile that is only ever laid, to bring about what the player cannot. */
export const laidTile = (draft: Draft, rest: Partial<Tile> = {}): KindId =>
  add(draft, tileOf({ role: 'tool', stock: stockOf(0), ...rest }));

export const seconds = (rolls: Rolls, least: number, most: number): number =>
  rolls.whole('seconds', least, most) * TICKS;

export const placeTiles = (draft: Draft, rolls: Rolls, count: number): KindId =>
  add(
    draft,
    tileOf({
      role: 'place',
      stock: stockOf(count, {
        place: rolls.among('where', ['edges', 'corners', 'centre', 'top']),
      }),
    }),
  );

export const wantsThem = (
  draft: Draft,
  of: KindId[],
  to: KindId | null,
): void => {
  draft.need = { need: 'move', of, to };
  if (to !== null) for (const kind of of) leads(draft, kind, to, 1);
};
