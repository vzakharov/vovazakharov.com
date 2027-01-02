import { plus, type Quad, type Room, type Vec3 } from '@/cube/entities/world';
import { block, heading, type Made, panel } from '@/cube/features/happenings';

/** What falls speeds up by, in room sides a second a second. */
export const WATER_FALLS = 1.96;

/** Seconds what is spilt on a floor takes to dry. */
export const DRIES = 75;

/** How far out each corner of a film is, 1 being all the way: as many as it has, an even number of them. */
type Edge = readonly number[];
const EVEN_EDGE: Edge = [1, 1, 1, 1, 1, 1, 1, 1];

/** A flat film of water, `placeAt` telling where a point of it so far across and so far down is, `halves` of that being as far as it goes. */
export function film(
  room: Room,
  placeAt: (across: number, down: number) => Vec3,
  [across, down]: readonly [number, number],
  made: Made,
  edge: Edge = EVEN_EDGE,
): Quad[] {
  if (Math.min(across, down) < 1e-5) return [];
  const count = edge.length;
  const corner = (nth: number): Vec3 => {
    const angle = ((nth + 0.5) / count) * 2 * Math.PI;
    const out = edge[nth % count] ?? 1;
    return placeAt(
      out * across * Math.cos(angle),
      out * down * Math.sin(angle),
    );
  };
  return Array.from({ length: count / 2 - 1 }, (_, strip) =>
    panel(
      room,
      [
        corner(strip),
        corner(count - 1 - strip),
        corner(count - 2 - strip),
        corner(strip + 1),
      ],
      made,
    ),
  );
}

/** How a drop is thrown: which way, how fast out and up, in room sides a second, and how big it is, in room sides. */
type Flung = Record<'way' | 'out' | 'up' | 'size', number>;

/** A drop `s` seconds after it was thrown from `at`, until it is on the floor. */
export function flung(
  room: Room,
  at: Vec3,
  { way, out, up, size }: Flung,
  s: number,
  made: Made,
): Quad[] {
  const rises = up * s - (WATER_FALLS / 2) * s * s;
  if (s <= 0 || at[1] + rises <= 0.002) return [];
  return block(
    room,
    plus(at, [out * s * Math.cos(way), rises, out * s * Math.sin(way)]),
    [size, size * 1.5, size],
    heading(way),
    made,
  );
}
