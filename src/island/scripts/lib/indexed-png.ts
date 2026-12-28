import type { Sized } from '@/kernel/shared/typings';

import { pngFileOf, type RgbTable } from '@/kernel/scripts/lib/png';

/** An image of palette indices, row-major, each below the palette's length. */
export type IndexedImage = Sized & {
  pixels: Uint8Array;
  /** `[r, g, b]` per index, at most 256. */
  palette: RgbTable;
};

/** The least PNG bit depth (1, 2, 4 or 8) that holds `colours` indices. */
const bitDepth = (colours: number) =>
  [1, 2, 4, 8].find((bits) => colours <= 2 ** bits) ?? 8;

/** `image` as an indexed-colour PNG, packed at the least bit depth. */
export function encodeIndexedPng({
  width,
  height,
  pixels,
  palette,
}: IndexedImage): Uint8Array {
  if (palette.length === 0 || palette.length > 256) {
    throw new Error(`A palette holds 1 to 256 colours, not ${palette.length}`);
  }
  if (pixels.length !== width * height) {
    throw new Error(`${pixels.length} pixels for ${width} × ${height}`);
  }
  const bits = bitDepth(palette.length);
  const perByte = 8 / bits;
  const stride = 1 + Math.ceil(width / perByte);
  const raw = new Uint8Array(stride * height);
  for (let y = 0; y < height; y += 1) {
    // Each row opens with filter type 0, none.
    for (let x = 0; x < width; x += 1) {
      const index = pixels[y * width + x] ?? 0;
      const at = y * stride + 1 + Math.floor(x / perByte);
      const shift = 8 - bits * ((x % perByte) + 1);
      raw[at] = (raw[at] ?? 0) | (index << shift);
    }
  }
  return pngFileOf({ width, height }, bits, raw, palette);
}
