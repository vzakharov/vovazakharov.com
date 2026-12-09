import { pick } from '@/kernel/shared/lib/collections';

import type { Layer, Stage } from '@/island/shared/frame';
import type { RiverNetwork } from '@/island/entities/terrain';

import type { FilledTile } from '../../lib/tile-protocol';
import type { TreeGround } from '../../model/tree-placing';
import type { Placed, TileSurfaces } from '../tile-store';

export type StandingIn = {
  /**
   * Whether finer tiles are drawn over part of this one, which then stands in
   * for the rest of its ground.
   */
  readonly standsIn: boolean;
};

/** A tenant's holding for one tile, placed for a frame. */
type TenantPiece<T> = Placed & StandingIn & { readonly held: T };

/**
 * What a layer other than the land keeps for each tile in hand — an instance
 * buffer of the trees on it, say: `make` runs as the tile arrives, `free`, if
 * the holding has anything to free, as it is let go, and `show` each frame, before any layer's `prepare`, with
 * exactly the tiles that frame draws.
 */
export type TileTenant<T> = {
  readonly make: (tile: FilledTile) => T;
  readonly free?: (held: T) => void;
  readonly show: (pieces: ReadonlyArray<TenantPiece<T>>) => void;
};

/** What a painter tells its layers of the world besides its tiles. */
export type LayersWorld = {
  /** The ground the world's cover stands on; none while its field is on the way. */
  readonly ground: () => TreeGround | null;
  /** The world's rivers; none while they are on the way. */
  readonly rivers: () => RiverNetwork | null;
  /**
   * Stills asked for so far: a layer seeing it rise holds everything in reach
   * of the eye in its next frame, however long that takes.
   */
  readonly stills: () => number;
};

/**
 * Where a layer takes up tenancy of the tiles. A layer lodges as it is built
 * on its stage, which is before the first tile arrives: a tile in hand
 * already holds nothing for a tenant lodged after it.
 */
export type TileLodge = LayersWorld & {
  readonly lodge: <T>(tenant: TileTenant<T>) => void;
};

/**
 * Builds one of the real look's layers on `stage`; `tiles` is where a layer
 * keeping buffers of its own for each tile lodges as it is built.
 */
export type RealLayerMaker = (stage: Stage, tiles: TileLodge) => Layer | null;

/** One tenant's holding for one tile, its type known only to the tenant. */
type Lodging = {
  readonly free: () => void;
  readonly place: (piece: Placed, standsIn: boolean) => void;
};

type Lodger = {
  readonly arrive: (tile: FilledTile) => Lodging;
  /** Shows the tenant what was placed since the last flush. */
  readonly flush: () => void;
};

function lodgerOf<T>({ make, free, show }: TileTenant<T>): Lodger {
  let pieces: Array<TenantPiece<T>> = [];
  return {
    arrive: (tile) => {
      const held = make(tile);
      return {
        free: () => {
          free?.(held);
        },
        place: ({ offset }, standsIn) => {
          pieces.push({ held, offset, standsIn });
        },
      };
    },
    flush: () => {
      show(pieces);
      pieces = [];
    },
  };
}

/** A world with no cover and no still asked for. */
const NO_WORLD: LayersWorld = {
  ground: () => null,
  rivers: () => null,
  stills: () => 0,
};

type Lodged<S> = {
  readonly own: S;
  readonly lodgings: readonly Lodging[];
};

/**
 * `surfaces` with tenants: each tile's surface carries beside it what every
 * lodged tenant made of the tile, freed with it and shown with it.
 */
export function lodgedTiles<S, P>(
  surfaces: TileSurfaces<S, P>,
  world: LayersWorld = NO_WORLD,
): TileLodge & { readonly surfaces: TileSurfaces<Lodged<S>, P> } {
  const lodgers: Lodger[] = [];
  return {
    ...world,
    lodge: (tenant) => {
      lodgers.push(lodgerOf(tenant));
    },
    surfaces: {
      ...pick(surfaces, 'freeCut'),
      make: (tile) => ({
        own: surfaces.make(tile),
        lodgings: lodgers.map(({ arrive }) => arrive(tile)),
      }),
      cut: ({ own }, key, except) => surfaces.cut(own, key, except),
      free: ({ own, lodgings }) => {
        surfaces.free(own);
        for (const { free } of lodgings) free();
      },
      show: (pieces) => {
        surfaces.show(
          pieces.map(({ whole, ...piece }) => ({ ...piece, whole: whole.own })),
        );
        for (const { whole, cut, ...placed } of pieces) {
          for (const { place } of whole.lodgings) place(placed, cut !== null);
        }
        for (const { flush } of lodgers) flush();
      },
    },
  };
}
