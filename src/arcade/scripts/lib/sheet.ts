/** Glasses side by side in one PNG, for an eye to judge. */
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

import type { Glass } from '@/arcade/shared/glass';

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const framed = Buffer.alloc(body.length + 8);
  framed.writeUInt32BE(data.length, 0);
  body.copy(framed, 4);
  framed.writeUInt32BE(crc32(body), body.length + 4);
  return framed;
}

/** `glass` as a PNG file's bytes, every dot `scale` pixels wide. */
export function pngOf({ wide, tall, pixels }: Glass, scale = 1): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(wide * scale, 0);
  header.writeUInt32BE(tall * scale, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const long = wide * scale * 3 + 1;
  const rows = Buffer.alloc(long * tall * scale);
  for (let y = 0; y < tall * scale; y += 1) {
    const from = Math.floor(y / scale) * wide;
    for (let x = 0; x < wide * scale; x += 1) {
      const at = (from + Math.floor(x / scale)) * 4;
      rows.set(pixels.subarray(at, at + 3), y * long + 1 + x * 3);
    }
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 6 })),
    chunk('IEND', new Uint8Array(0)),
  ]);
}

/** The gap between two glasses, in dots. */
const GAP = 6;

/** Writes `rows` of glasses, each row as wide as it is, to `path`. */
export function writeSheet(
  path: string,
  rows: ReadonlyArray<readonly Glass[]>,
  scale = 1,
): void {
  const sum = (sizes: readonly number[]): number =>
    sizes.reduce((all, size) => all + size + GAP, GAP);
  const wide = Math.max(...rows.map((row) => sum(row.map((one) => one.wide))));
  const talls = rows.map((row) => Math.max(0, ...row.map((one) => one.tall)));
  const tall = sum(talls);
  const pixels = new Uint8ClampedArray(wide * tall * 4).fill(48);
  let top = GAP;
  for (const [n, row] of rows.entries()) {
    let left = GAP;
    for (const glass of row) {
      for (let y = 0; y < glass.tall; y += 1) {
        const from = y * glass.wide * 4;
        pixels.set(
          glass.pixels.subarray(from, from + glass.wide * 4),
          ((top + y) * wide + left) * 4,
        );
      }
      left += glass.wide + GAP;
    }
    top += (talls[n] ?? 0) + GAP;
  }
  writeFileSync(path, pngOf({ wide, tall, pixels }, scale));
}
