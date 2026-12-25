import type { Happening, KindId } from '@/arcade/entities/game';

import type { Deck, Sounding } from './deck';
import type { Rig } from './rig';

/** What has happened since the last frame, each thing once. */
export type Heard = ReadonlyArray<readonly [Happening, KindId]>;

/** How many effects are begun at once. */
const TOGETHER = 2;

/** The share of an effect that is left when any other may cut it short. */
const NEARLY_OVER = 0.35;

/** An effect on a channel: how much it matters, and until when. */
type Held = Sounding & { matters: number; begins: number; ends: number };

/** What sounds the effects of a rig on `deck`, a weightier one in place of a lighter. */
export function conductEffects(
  { sampleRate: rate, chip, effects, cry }: Rig,
  deck: Deck,
): (heard: Heard, progress: number) => void {
  const held = new Map<number, Held>();
  const times = new Map<string, number>();

  const isFree = (channel: number, weight: number): boolean => {
    const had = held.get(channel);
    if (had === undefined || weight >= had.matters) return true;
    const left = (had.ends - deck.clock()) / (had.ends - had.begins);
    return left < NEARLY_OVER;
  };

  return (heard, progress) => {
    const at = deck.clock();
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
        held.set(channel, { ...sounding, matters, begins: at, ends: until });
      }
    }
  };
}
