import { assemble, type Wgsl, wgsl } from '@/gpu/shared/shader';

import { GROUND_SHAPE } from './ground-shape.shader.generated';
import { GROUND_WETNESS } from './ground-wetness.shader.generated';
import { SHORE_WATER } from './shore-water.shader.generated';
import { SUN_SHADOW } from './sun-shadow.shader.generated';

/**
 * What the outdoors' shaders leave to the world they are drawn in. Each is a
 * module declaring the functions the outdoors calls, with their signatures
 * and a body that stands for none: a shader that reaches one is assembled by
 * `worldSource`, with the consumer's module of the same functions in its
 * place.
 */
const WORLD_SLOTS: ReadonlySet<Wgsl> = new Set([
  GROUND_SHAPE,
  GROUND_WETNESS,
  SHORE_WATER,
  SUN_SHADOW,
]);

/**
 * A consumer's module for `slot`: `listing` declares every function the slot
 * does, with the slot's signatures, over the consumer's own `needs`.
 */
export const supplies = (slot: Wgsl, listing: string, ...needs: Wgsl[]): Wgsl =>
  wgsl(slot.id, listing, ...needs);

/**
 * The source of `roots` and everything they need, each world slot they reach
 * replaced by the piece of `world` that supplies it. Throws on a slot reached
 * that `world` leaves empty, and on a supply that needs what reaches its own slot.
 */
export function worldSource(
  roots: readonly Wgsl[],
  world: readonly Wgsl[],
): string {
  const supplied = new Map(world.map((piece) => [piece.id, piece]));
  const settled = new Map<Wgsl, Wgsl>();
  const settling = new Set<Wgsl>();
  const settle = (piece: Wgsl): Wgsl => {
    const known = settled.get(piece);
    if (known !== undefined) return known;
    if (WORLD_SLOTS.has(piece)) {
      const supply = supplied.get(piece.id);
      if (supply === undefined) {
        throw new Error(`Nothing supplies the world's ${piece.id}`);
      }
      const placed = settle(supply);
      settled.set(piece, placed);
      return placed;
    }
    if (settling.has(piece)) {
      throw new Error(`${piece.id} needs a slot whose supply needs it`);
    }
    settling.add(piece);
    const placed = { ...piece, needs: piece.needs.map((need) => settle(need)) };
    settling.delete(piece);
    settled.set(piece, placed);
    return placed;
  };
  return assemble(roots.map((root) => settle(root)));
}
