/** PNG files a script writes, made here. */
import { crc32, deflateSync } from 'node:zlib';

import type { Sized } from '@/kernel/shared/typings';

/** An image as rows of RGB bytes. */
export type Picture = Sized & { rgb: Uint8Array };

/** `[r, g, b]` per index. */
export type RgbTable = ReadonlyArray<readonly [number, number, number]>;

/** What a dot is told by, in PNG's own numbers. */
const RGB = 2;
const INDEXED = 3;

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const framed = Buffer.alloc(body.length + 8);
  framed.writeUInt32BE(data.length, 0);
  body.copy(framed, 4);
  framed.writeUInt32BE(crc32(body), body.length + 4);
  return framed;
}

/**
 * The file of an image `bits` deep whose `rows` are packed already, each
 * behind the byte that names its filter; indexed where there is a `palette`.
 */
export function pngFileOf(
  { width, height }: Sized,
  bits: number,
  rows: Uint8Array,
  palette?: RgbTable,
): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([bits, palette === undefined ? RGB : INDEXED], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    ...(palette === undefined
      ? []
      : [chunk('PLTE', Uint8Array.from(palette.flat()))]),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ]);
}

/** `picture` as a PNG file's bytes. */
export function pngOf({ width, height, rgb }: Picture): Buffer {
  const long = width * 3;
  const rows = Buffer.alloc((long + 1) * height);
  for (let y = 0; y < height; y += 1) {
    rows.set(rgb.subarray(y * long, (y + 1) * long), y * (long + 1) + 1);
  }
  return pngFileOf({ width, height }, 8, rows);
}
