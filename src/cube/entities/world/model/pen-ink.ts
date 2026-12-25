import { lerp } from '@/scene/shared/lib/ease';

import type { Inked, PenKind } from '@/cube/shared/backend-protocol';
import { hsl, luminance, toHex } from '@/cube/shared/lib/colour';

/** The blue ballpoint anyone has had, which is each player's first pen. */
export const FIRST_PEN: Inked = { kind: 'ballpoint', ink: 0x1c_2f_8f };

/** What the inks of a kind of pen are, each at its palest and at its darkest. */
type Inks = Record<
  'light' | 'vivid',
  readonly [palest: number, darkest: number]
>;

/**
 * The `light` an ink gives back, 0 to 1, is legible on paper and not yet black;
 * how `vivid` it is, 0 to 1, leaves none but a pencil's without a colour, that
 * one going over into graphite.
 */
const INKS: Record<PenKind, Inks> = {
  ballpoint: { light: [0.18, 0.035], vivid: [0.82, 0.82] },
  marker: { light: [0.22, 0.045], vivid: [0.92, 0.92] },
  pencil: { light: [0.16, 0.03], vivid: [0.75, 0.03] },
  crayon: { light: [0.24, 0.05], vivid: [0.86, 0.86] },
};

/**
 * The ink of `hue`, in degrees, in a pen of `kind`, `depth` of the way from the
 * palest it comes in to the darkest: as light as any other of that kind and
 * depth, whatever its hue, so that a yellow is as legible on paper as a blue.
 */
export function inkOf(kind: PenKind, hue: number, depth: number): number {
  const { light, vivid } = INKS[kind];
  const wanted = light[0] * (light[1] / light[0]) ** depth;
  // Late, so that only the darkest go grey.
  const saturation = lerp(vivid[0], vivid[1], depth ** 3);
  let [darker, lighter] = [0, 1];
  // To well under a step of a channel.
  for (let i = 0; i < 12; i += 1) {
    const middle = (darker + lighter) / 2;
    if (luminance(hsl(hue, saturation, middle)) < wanted) darker = middle;
    else lighter = middle;
  }
  return toHex(hsl(hue, saturation, darker));
}
