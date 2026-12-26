import type { Happening, KindId } from '@/arcade/entities/game';

import type { Weighty } from '../../effects';
import type { Rig } from '../../rig';
import type { Deck, Sounding } from './deck';
import type { Stretch } from './tape';

/** What has happened since the last frame, each thing once. */
export type Heard = ReadonlyArray<readonly [Happening, KindId]>;

/** How many effects are begun at once. */
const TOGETHER = 2;

/** The share of an effect that is left when any other may cut it short. */
const NEARLY_OVER = 0.35;

/** An effect that is on a channel. */
type Held = Sounding & Stretch & Weighty;

/** What sounds the effects of a rig on `deck`, a weightier one in place of a lighter, and says when the last of them is over. */
export function conductEffects(
  { sampleRate: rate, chip, effects, cry }: Rig,
  deck: Deck,
): (heard: Heard, progress: number) => number {
  const held = new Map<number, Held>();
  const times = new Map<string, number>();

  const isFree = (channel: number, weight: number): boolean => {
    const had = held.get(channel);
    if (had === undefined || weight >= had.matters) return true;
    const left = (had.endsAt - deck.playhead()) / (had.endsAt - had.startsAt);
    return left < NEARLY_OVER;
  };

  return (heard, progress) => {
    const at = deck.playhead();
    const asked = heard.map(([what, kind]) => {
      const key = `${what}/${String(kind)}`;
      const nth = times.get(key) ?? 0;
      times.set(key, nth + 1);
      return effects(what, kind, { progress, nth });
    });
    const taken = new Set<number>();
    for (const effect of asked
      .toSorted((one, other) => other.matters - one.matters)
      .slice(0, TOGETHER)) {
      const { matters } = effect;
      for (const part of ['tone', 'burst'] as const) {
        const channel = chip.channels[part];
        if (taken.has(channel) || !isFree(channel, matters)) continue;
        const samples = cry(part, effect);
        if (samples === null) continue;
        const until = at + samples.length / rate;
        taken.add(channel);
        held.get(channel)?.cut(at);
        deck.hush(channel, at, until);
        const sounding = deck.over(samples, at);
        held.set(channel, {
          ...sounding,
          matters,
          startsAt: at,
          endsAt: until,
        });
      }
    }
    return Math.max(at, ...[...held.values()].map(({ endsAt }) => endsAt));
  };
}
