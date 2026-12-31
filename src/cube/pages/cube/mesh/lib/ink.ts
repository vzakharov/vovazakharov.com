/// <reference types="@webgpu/types" />

import type { Counted } from '@/kernel/shared/typings';

import {
  type Placed,
  plus,
  type Room,
  roomKey,
  times,
  type Vec3,
} from '@/cube/entities/world';
import type { Inked } from '@/cube/features/talk';

/** Lines of ink as the GPU takes them: one piece after another, `count` in all. */
export type Ink = Counted & { data: Float32Array<ArrayBuffer> };

/** Floats of a piece: its two ends, the way its sheet faces, and its pen. */
const PIECE_FLOATS = 12;

/** The pieces of ink as `ink-stage.wgsl`'s `Piece` has them, one drawn at a time. */
export const INK_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: PIECE_FLOATS * 4,
  stepMode: 'instance',
  attributes: [0, 1, 2, 3].map((shaderLocation) => ({
    shaderLocation,
    offset: shaderLocation * 12,
    format: 'float32x3',
  })),
};

/** How many pieces a line of so many points is; one point is a dot, a piece of no length. */
const piecesOf = ({ points }: Inked): number =>
  points.length === 1 ? 1 : Math.max(0, points.length - 1);

/** Where `point` of a room `placed` so is in the frame it is placed in. */
const putIn = ({ origin, roomSide }: Placed, point: Vec3): Vec3 =>
  plus(origin, times(point, roomSide));

/** The ink of `lines` in the frame `placedIn` puts their rooms in. */
export function packInk(
  lines: readonly Inked[],
  placedIn: (room: Room) => Placed,
): Ink {
  let count = 0;
  for (const line of lines) count += piecesOf(line);
  const data = new Float32Array(count * PIECE_FLOATS);
  const places = new Map<string, Placed>();
  let at = 0;
  for (const line of lines) {
    const { points, outward, strokeWide, hides, isOneSided, room } = line;
    const key = roomKey(room);
    const place = places.get(key) ?? placedIn(room);
    places.set(key, place);
    const pen = [(strokeWide / 2) * place.roomSide, hides, isOneSided ? 1 : 0];
    for (let i = 0; i < piecesOf(line); i += 1) {
      const from = points[i];
      const to = points[i + 1] ?? from;
      if (from === undefined || to === undefined) break;
      data.set(
        [...putIn(place, from), ...putIn(place, to), ...outward, ...pen],
        at,
      );
      at += PIECE_FLOATS;
    }
  }
  return { data, count };
}
