/// <reference types="@webgpu/types" />

import { SURFACES } from '@/cube/shared/lib/surface';

import { COACH_PARTS } from '../../../train-stage';
import type { Plate } from './plates';

/** How many faces one cannot see through, and how many one can. */
export type FaceCounts = { solid: number; panes: number };

/** Faces as the GPU takes them, four vertices each: those one cannot see through first, then the panes. */
export type Faces = FaceCounts & { vertices: ArrayBuffer };

/** A vertex: where it is, in metres; the way it is lit from; a word of what it is of; its paint, or, on a sign, its place there. */
const VERTEX_BYTES = 24;

export const COACH_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: VERTEX_BYTES,
  attributes: [
    { shaderLocation: 0, offset: 0, format: 'float32x3' },
    { shaderLocation: 1, offset: 12, format: 'snorm8x4' },
    { shaderLocation: 2, offset: 16, format: 'uint32' },
    { shaderLocation: 3, offset: 20, format: 'uint32' },
  ],
};

/** Where in a vertex's word the bits begin that `train-stage.wgsl` takes it apart by. */
const INDOORS_BIT = 8;
const PART_BIT = 9;

const wordOf = ({ coat: { surface, part, isInner } }: Plate): number =>
  SURFACES.indexOf(surface) |
  ((isInner ? 1 : 0) << INDOORS_BIT) |
  (COACH_PARTS.indexOf(part) << PART_BIT);

/** A place on a sign, across and down it from 0 to 1, as one word. */
const placeWord = ([across, down]: readonly [number, number]): number =>
  Math.round(across * 0xff_ff) | (Math.round(down * 0xff_ff) << 16);

/** Whether one sees through it: a window's glass, or a door's, which slides with its leaf. */
const isPane = ({ coat: { surface, part } }: Plate): boolean =>
  surface === 'glass' &&
  (part === 'pane' || part === 'leading' || part === 'trailing');

export function packed(plates: readonly Plate[]): Faces {
  const solid = plates.filter((plate) => !isPane(plate));
  const panes = plates.filter((plate) => isPane(plate));
  const vertices = new ArrayBuffer(plates.length * 4 * VERTEX_BYTES);
  const view = new DataView(vertices);
  let at = 0;
  for (const plate of [...solid, ...panes]) {
    const { around, normals, printed, coat } = plate;
    const word = wordOf(plate);
    for (const [nth, corner] of around.entries()) {
      for (const [axis, metres] of corner.entries())
        view.setFloat32(at + axis * 4, metres, true);
      const normal = normals[nth] ?? normals[0];
      for (const [axis, share] of normal.entries())
        view.setInt8(at + 12 + axis, Math.round(share * 127));
      view.setUint32(at + 16, word, true);
      const place = printed?.[nth];
      view.setUint32(at + 20, place ? placeWord(place) : coat.paint, true);
      at += VERTEX_BYTES;
    }
  }
  return { vertices, solid: solid.length, panes: panes.length };
}
