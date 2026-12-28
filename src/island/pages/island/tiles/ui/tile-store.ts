import type { CanDispose } from '@/kernel/shared/typings';

import type { Centred } from '@/scene/shared/lib/plane';

import type { CubeCell, Vec3 } from '@/island/shared/globe';
import {
  CUBE_MIN_LEVEL,
  cubeTileId,
  type TileKeyed,
  type TileMesh,
} from '@/island/entities/terrain';

import { type FilledTile, orderId } from '../lib/tile-protocol';
import type { Cut } from '../model/tile-cover';

/** Tile variants held before the least recently drawn are let go. */
const CAPACITY = 900;

/**
 * How much farther a stand-in's depth is drawn than it lies, as a share of the
 * view depth: enough that the finer tiles it is cut around win where the two
 * overlap, little enough that it still hides ground beyond it.
 */
export const STAND_IN_PUSH = 0.03;

/** A held variant to draw, all of it but the finer tiles `except`. */
export type DrawnPiece = Cut & { readonly id: string };

/** Tiles held until disposed, which can all be let go at once. */
export type HeldTiles = CanDispose & {
  /** Lets every tile go, root tiles included, for a world rebuilt from scratch. */
  readonly clear: () => void;
};

/** A tile's surface, all of it. */
type Whole<S> = { readonly whole: S };

/** The mesh a surface was made from, whose indices its cuts are taken from. */
export type Built = { readonly built: TileMesh<CubeCell> };

/**
 * Metres from the eye to a tile's centre — the subtraction is float64, so
 * only the small remainder reaches the GPU.
 */
export type Placed = { readonly offset: Vec3 };

/**
 * One piece as a renderer shows it: a tile whole, or with `cut` the same tile
 * less the finer tiles drawn over it.
 */
type ShownPiece<S, P> = Whole<S> & Placed & { readonly cut: P | null };

/**
 * What a renderer makes of a tile: `make` its surface, `cut` a part of it
 * drawing all but the tiles `except`, `free` either, and `show` exactly the
 * pieces of one frame.
 */
export type TileSurfaces<S, P> = {
  readonly make: (tile: FilledTile) => S;
  readonly cut: (whole: S, key: CubeCell, except: readonly CubeCell[]) => P;
  readonly free: (whole: S) => void;
  readonly freeCut: (part: P) => void;
  readonly show: (pieces: ReadonlyArray<ShownPiece<S, P>>) => void;
};

/**
 * Held tiles by variant, an `orderId`: one cell can be held under several
 * neighbour levels at once.
 */
export type TileStore = HeldTiles & {
  readonly has: (id: string) => boolean;
  /** Whether some variant of the tile `cubeTileId` names is held. */
  readonly hasTile: (tileId: string) => boolean;
  /**
   * The first of `preferred` (variant ids of `key`) held, else the variant of
   * `key` added last, if any.
   */
  readonly variantOf: (
    key: CubeCell,
    preferred: readonly string[],
  ) => string | undefined;
  readonly add: (tile: FilledTile) => void;
  /** Shows exactly `pieces`, each placed at its centre less `eye`. */
  readonly draw: (pieces: readonly DrawnPiece[], eye: Vec3) => void;
  /** Lets the least recently drawn go past `CAPACITY`, never one in `keep` nor a root tile. */
  readonly evict: (keep: ReadonlySet<string>) => void;
  readonly size: () => number;
};

/** `centre` is the tile's world position, float64. */
type Held<S, P> = TileKeyed<CubeCell> &
  Readonly<Centred<Vec3>> &
  Whole<S> & {
    /** The tile less `cut`, the last such piece drawn. */
    partial: { readonly cut: string; readonly part: P } | null;
    lastDrawn: number;
  };

/** The tiles in hand, each as the surface `surfaces` makes of it. */
export function tileStore<S, P>(surfaces: TileSurfaces<S, P>): TileStore {
  const held = new Map<string, Held<S, P>>();
  /** Each held tile's variant ids, in the order they were added. */
  const variants = new Map<string, string[]>();
  let frame = 0;

  const dropPartial = (entry: Held<S, P>) => {
    if (entry.partial !== null) surfaces.freeCut(entry.partial.part);
    entry.partial = null;
  };

  /** `entry` cut to all but `except`, built once per cut. */
  const partialOf = (entry: Held<S, P>, except: readonly CubeCell[]) => {
    const cut = except
      .map((key) => cubeTileId(key))
      .toSorted()
      .join(' ');
    if (entry.partial?.cut === cut) return entry.partial.part;
    dropPartial(entry);
    const part = surfaces.cut(entry.whole, entry.key, except);
    entry.partial = { cut, part };
    return part;
  };

  const release = (id: string, entry: Held<S, P>) => {
    dropPartial(entry);
    surfaces.free(entry.whole);
    held.delete(id);
    const tileId = cubeTileId(entry.key);
    const left = (variants.get(tileId) ?? []).filter((other) => other !== id);
    if (left.length === 0) variants.delete(tileId);
    else variants.set(tileId, left);
  };

  const clear = () => {
    for (const [id, entry] of held) release(id, entry);
  };

  return {
    has: (id) => held.has(id),
    hasTile: (tileId) => variants.has(tileId),
    variantOf: (key, preferred) =>
      preferred.find((id) => held.has(id)) ??
      variants.get(cubeTileId(key))?.at(-1),
    add: (tile) => {
      const { key, land, sea } = tile;
      const id = orderId(tile);
      const known = held.get(id);
      if (known !== undefined) release(id, known);
      const source = land ?? sea;
      if (source === null)
        throw new Error(`tile ${cubeTileId(key)}: no surface`);
      const [cx = 0, cy = 0, cz = 0] = source.centre;
      held.set(id, {
        key,
        whole: surfaces.make(tile),
        partial: null,
        centre: [cx, cy, cz],
        lastDrawn: -1,
      });
      variants.set(cubeTileId(key), [
        ...(variants.get(cubeTileId(key)) ?? []),
        id,
      ]);
    },
    draw: (pieces, eye) => {
      frame += 1;
      surfaces.show(
        pieces.flatMap(({ id, except }) => {
          const entry = held.get(id);
          if (entry === undefined) return [];
          entry.lastDrawn = frame;
          const {
            whole,
            centre: [x, y, z],
          } = entry;
          return [
            {
              whole,
              cut: except.length === 0 ? null : partialOf(entry, except),
              offset: [x - eye[0], y - eye[1], z - eye[2]],
            },
          ];
        }),
      );
    },
    evict: (keep) => {
      if (held.size <= CAPACITY) return;
      const candidates = [...held.entries()]
        .filter(([id, { key }]) => !keep.has(id) && key.level > CUBE_MIN_LEVEL)
        .toSorted(([, a], [, b]) => a.lastDrawn - b.lastDrawn);
      for (const [id, entry] of candidates.slice(0, held.size - CAPACITY)) {
        release(id, entry);
      }
    },
    clear,
    size: () => held.size,
    dispose: clear,
  };
}
