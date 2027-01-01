import type { Ranged } from '@/kernel/shared/typings';

import { clamp, lerp } from '@/scene/shared/lib/ease';

import type { Moment } from '@/sound/shared/speech';

import { base64url, base64urlBytes } from '@/cube/shared/backend-protocol';

import { type Heard, STILL_MOUTH } from '../../listening';

/** How a number crosses the wire: as a byte, `from` its least `to` its most. */
type Packed = Ranged & {
  name: keyof Heard;
  /** Whether it goes as its root, so that a quiet sound keeps its steps. */
  isRoot?: boolean;
};

/** Every number of a frame, in the order they go in: as many bytes as `FRAME_CHARACTERS` spell. */
const PACKED: readonly Packed[] = [
  { name: 'f1', from: 150, to: 1100 },
  { name: 'f2', from: 500, to: 2800 },
  { name: 'f3', from: 1400, to: 3800 },
  { name: 'damp', from: 1, to: 14 },
  { name: 'voicing', from: 0, to: 2, isRoot: true },
  { name: 'hiss', from: 0, to: 2, isRoot: true },
  { name: 'hissCentre', from: 500, to: 8000 },
  { name: 'hissWidth', from: 300, to: 6000 },
  { name: 'semitones', from: -18, to: 18 },
];

/** `frames` as they cross the wire, in base64url. */
export const packedMouth = (frames: readonly Heard[]): string =>
  base64url(
    Uint8Array.from(
      frames.flatMap((frame) =>
        PACKED.map(({ name, from, to, isRoot = false }) => {
          const value = frame[name];
          const put = isRoot ? Math.sqrt(Math.max(0, value)) : value;
          return Math.round(
            ((clamp(put, from, to) - from) / (to - from)) * 255,
          );
        }),
      ),
    ),
  );

/** The frames that `text` was packed of, as a mouth is steered by them. */
export function unpackedMouth(text: string): Moment[] {
  const bytes = base64urlBytes(text);
  return Array.from({ length: bytes.length / PACKED.length }, (_, frame) => {
    const moment = { ...STILL_MOUTH };
    for (const [i, { name, from, to, isRoot = false }] of PACKED.entries()) {
      const byte = bytes[frame * PACKED.length + i] ?? 0;
      const put = lerp(from, to, byte / 255);
      moment[name] = isRoot ? put ** 2 : put;
    }
    return moment;
  });
}
