import { clamp, lerp } from '@/scene/shared/lib/ease';

import type { Moment } from '@/sound/shared/speech';

import { base64url, base64urlBytes } from '@/cube/shared/backend-protocol';

import { type Heard, STILL_MOUTH } from '../../listening';

/** How a number crosses the wire: as a byte, from `low` to `high`. */
type Packed = {
  name: keyof Heard;
  low: number;
  high: number;
  /** Whether it goes as its root, so that a quiet sound keeps its steps. */
  isRoot?: boolean;
};

/** Every number of a frame, in the order they go in: as many bytes as `FRAME_CHARACTERS` spell. */
const PACKED: readonly Packed[] = [
  { name: 'f1', low: 150, high: 1100 },
  { name: 'f2', low: 500, high: 2800 },
  { name: 'f3', low: 1400, high: 3800 },
  { name: 'damp', low: 1, high: 14 },
  { name: 'voicing', low: 0, high: 2, isRoot: true },
  { name: 'hiss', low: 0, high: 2, isRoot: true },
  { name: 'hissCentre', low: 500, high: 8000 },
  { name: 'hissWidth', low: 300, high: 6000 },
  { name: 'semitones', low: -18, high: 18 },
];

/** `frames` as they cross the wire, in base64url. */
export const packedMouth = (frames: readonly Heard[]): string =>
  base64url(
    Uint8Array.from(
      frames.flatMap((frame) =>
        PACKED.map(({ name, low, high, isRoot = false }) => {
          const value = frame[name];
          const put = isRoot ? Math.sqrt(Math.max(0, value)) : value;
          return Math.round(
            ((clamp(put, low, high) - low) / (high - low)) * 255,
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
    for (const [i, { name, low, high, isRoot = false }] of PACKED.entries()) {
      const byte = bytes[frame * PACKED.length + i] ?? 0;
      const put = lerp(low, high, byte / 255);
      moment[name] = isRoot ? put ** 2 : put;
    }
    return moment;
  });
}
