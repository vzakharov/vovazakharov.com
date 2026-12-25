import type { Happening, KindId } from '@/arcade/entities/game';

import type { Deck, Sounding } from './deck';
import type { Rig } from './rig';

/** What has happened since the last frame, each thing once, by a name of its own. */
export type Heard = ReadonlyMap<string, readonly [Happening, KindId]>;

/** How many effects are begun at once. */
const TOGETHER = 2;

/** The share of an effect that is left when any other may cut it short. */
const NEARLY_OVER = 0.35;

/** An effect on a channel: how much it matters, and until when. */
type Held = Sounding & { weight: number; from: number; until: number };

/** What sounds the effects of a rig on `deck`, a weightier one in place of a lighter. */
export function conductEffects(
  { chip, effects, cry }: Rig,
  deck: Deck,
): (heard: Heard, progress: number) => void {
  const held = new Map<number, Held>();
  const times = new Map<string, number>();

  const isFree = (channel: number, weight: number): boolean => {
    const had = held.get(channel);
    if (had === undefined || weight >= had.weight) return true;
    const left = (had.until - deck.now()) / (had.until - had.from);
    return left < NEARLY_OVER;
  };

  return (heard, progress) => {
    const at = deck.now();
    const asked = [...heard.values()].map(([what, kind]) => {
      const key = `${what}/${String(kind)}`;
      const nth = times.get(key) ?? 0;
      times.set(key, nth + 1);
      return effects(what, kind, { progress, nth });
    });
    const taken = new Set<number>();
    for (const { weight, loud, ...cries } of asked
      .toSorted((one, other) => other.weight - one.weight)
      .slice(0, TOGETHER)) {
      for (const part of ['tone', 'burst'] as const) {
        const channel = chip.channels[part];
        const track = cries[part];
        if (track === undefined || taken.has(channel)) continue;
        if (!isFree(channel, weight)) continue;
        const samples = cry(part, track, loud, deck.rate);
        const until = at + samples.length / deck.rate;
        taken.add(channel);
        held.get(channel)?.cut(at);
        deck.hush(channel, at, until);
        const sounding = deck.over(samples, at);
        held.set(channel, { ...sounding, weight, from: at, until });
      }
    }
  };
}
