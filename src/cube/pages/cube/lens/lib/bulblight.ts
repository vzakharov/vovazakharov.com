import { ramp, smoothstep } from '@/scene/shared/lib/ease';

import type { SeenAt } from '@/nature/shared/lib/seen';

import { faltering } from '@/cube/entities/theme';

import type { LitFrom } from './firelight';

/** How many bulbs light a frame at the most, as `lens-stage.wgsl` has it. */
export const BULBS_MOST = 16;

/**
 * A light of a tunnel: where it is in the eye's frame, and in `w` 1, or -1 for
 * a station's lamps at the mouth of it; and the word a bulb falters by.
 */
export type TunnelLight = { light: LitFrom; word: number };

/** A frame that the lights of a tunnel may light: all of them the eye may come to see from its room. */
export type Bulblit = { bulbs: readonly TunnelLight[] };

/**
 * How many rooms off a bulb begins to fail, and how many off it never burns.
 * The dark at the end of a tunnel begins where its lamps do not catch, so
 * nothing lit is ever seen to stop short.
 */
const FAILS = { from: 9, to: 17 } as const;

/** By the cosine of how far from the middle of the view it is, where a light begins to count as farther off, and where as twice as far. */
const BESIDE = 0.2;
const BEHIND = -0.3;

/** How much of its light a bulb keeps while it dips, and gives while it tries to start. */
const DIPS_TO = 0.15;
const TRIES_AT = 0.6;

/** How strongly a bulb whose `share` of the way in from the dark is 0 to 1 burns: trying to start, more and more often, then catching and dipping, less and less. */
function burning(
  share: number,
  { seconds, hour }: SeenAt,
  word: number,
): number {
  const fails = faltering(seconds, hour, word, 1 - Math.abs(2 * share - 1));
  if (share >= 0.5) return fails ? DIPS_TO : 1;
  return fails ? TRIES_AT : 0;
}

/**
 * Those of a tunnel's `bulbs` that light the frame `seen`, as the shaders take
 * them, nearest first: each where it is, and in `w` the share of its full light
 * it gives, a station's lamps at the mouth of a tunnel theirs below 0. What is
 * behind the eye counts as farther than it is, its light falling on nothing in
 * view from where a bulb ahead still shows.
 */
export function bulbsAlight(
  bulbs: readonly TunnelLight[],
  seen: SeenAt,
): LitFrom[] {
  const { viewProjection: m, eye } = seen;
  const ranked = bulbs
    .map(({ light, word }) => {
      const [x, y, z] = light;
      const away = Math.hypot(x - eye[0], y - eye[1], z - eye[2]);
      // A point's clip `w` is how far along the gaze it is.
      const along =
        (m[3] ?? 0) * x + (m[7] ?? 0) * y + (m[11] ?? 0) * z + (m[15] ?? 0);
      const isBehind = smoothstep(BESIDE, BEHIND, along / Math.max(away, 1e-6));
      return { light, word, distance: away * (1 + isBehind) };
    })
    .toSorted((a, b) => a.distance - b.distance);
  const end = Math.min(FAILS.to, ranked[BULBS_MOST]?.distance ?? Infinity);
  const from = (FAILS.from / FAILS.to) * end;
  return ranked.slice(0, BULBS_MOST).flatMap(({ light, word, distance }) => {
    const [x, y, z, sign] = light;
    const share = 1 - ramp(distance, from, end);
    const level = sign < 0 ? -share : burning(share, seen, word);
    return level === 0 ? [] : [[x, y, z, level] as const];
  });
}
