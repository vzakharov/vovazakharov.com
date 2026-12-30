import type { RoomCue } from '@/cube/shared/lib/acoustics';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { Vec3 } from '@/cube/entities/world';
import type { IntoNight } from '@/cube/features/creatures';
import type { RoomSound } from '@/cube/features/happenings';

/** A sound of a night: what, at what second since dusk, and how loud. */
export type Cried = readonly [cue: RoomCue, at: number, loudness: number];

/** An instant, by how far into a night it is. */
type SinceDusk = AtEpoch & IntoNight;

/** Seconds a sound goes on being told of, which is as long as any lasts. */
const TOLD_FOR = 2;

/** The second since the epoch a night's second `at` is, to the hundredth, so that every frame of a sound names the same one. */
export const secondOf = (
  { epochMs, sinceDusk }: SinceDusk,
  at: number,
): number => Math.round((epochMs / 1000 - sinceDusk + at) * 100) / 100;

/** Those of `cries` that sound at an instant, all of them from `source`. */
export const soundingAt = (
  cries: readonly Cried[],
  now: SinceDusk,
  source: Vec3,
): RoomSound[] =>
  cries
    .filter(([, at]) => now.sinceDusk >= at && now.sinceDusk < at + TOLD_FOR)
    .map(([cue, at, loudness]) => ({
      cue,
      source,
      loudness,
      sinceEpoch: secondOf(now, at),
    }));
