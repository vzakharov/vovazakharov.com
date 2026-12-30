import { clamp01 } from '@/scene/shared/lib/ease';

import { filterOf, noise } from '@/sound/shared/signal';

import { bodyAt } from './bodies';
import type { Held } from './kinds';

const TABLE = 2048;
/** Hertz over which nothing of a held note is worth its cost. */
const TOP = 10_000;

/** One turn of a wave of `loud`'s harmonics, each `softer` by its number to that power; its end is its beginning again. */
function waveOf(loud: readonly number[], softer: number): Float32Array {
  const wave = new Float32Array(TABLE + 1);
  for (const [n, force] of loud.entries()) {
    const nth = n + 1;
    const by = force * nth ** -softer;
    if (by === 0) continue;
    // Harmonics that all begin at once stand up in a spike.
    const from = nth * nth * 0.7;
    for (let at = 0; at <= TABLE; at += 1) {
      const turn = (at === TABLE ? 0 : at) / TABLE;
      wave[at] =
        (wave[at] ?? 0) + by * Math.sin(2 * Math.PI * nth * turn + from);
    }
  }
  return wave;
}

/** A note of `voice` at `hertz` for as long as `seconds`, which nobody has let go of yet. */
export function heldNote(
  { harmonics, body, speaks, vibrato, breath, players }: Held,
  hertz: number,
  seconds: number,
  rate: number,
): Float32Array {
  const count = Math.max(
    1,
    Math.min(40, Math.floor(Math.min(TOP, rate * 0.42) / hertz)),
  );
  const loud = Array.from(
    { length: count },
    (_, n) => harmonics(n + 1) * bodyAt(body, (n + 1) * hertz),
  );
  const [bright, dull] = [waveOf(loud, 0), waveOf(loud, 0.9)];
  const samples = new Float32Array(Math.ceil(seconds * rate));
  const [trembles, cents, after] = vibrato;
  for (const [n, apart] of players.entries()) {
    const step = (TABLE * hertz * 2 ** (apart / 1200)) / rate;
    const deep = (cents / 1200) * Math.LN2;
    // No two of them tremble or begin together.
    const turned = n * 1.9;
    let at = ((n * 0.37 + 0.1) % 1) * TABLE;
    const speaking = speaks * (1 + 0.25 * n);
    for (let i = 0; i < samples.length; i += 1) {
      const t = i / rate;
      const spoken = 1 - Math.exp((-3 * t) / speaking);
      const sets = after === 0 ? 1 : clamp01(t / after - 0.4);
      const sways = sets * deep * Math.sin(2 * Math.PI * trembles * t + turned);
      // A note comes up to its pitch from a little under it.
      const under = 0.012 * Math.exp((-5 * t) / speaking);
      at += step * (1 + sways - under);
      if (at >= TABLE) at -= TABLE;
      const low = Math.floor(at);
      const between = at - low;
      const lit =
        spoken * (0.72 + 0.28 * Math.exp(-t / (4 * speaking)) + sways * 3);
      const one = lit * (bright[low] ?? 0) + (1 - lit) * (dull[low] ?? 0);
      const next =
        lit * (bright[low + 1] ?? 0) + (1 - lit) * (dull[low + 1] ?? 0);
      samples[i] = (samples[i] ?? 0) + spoken * (one + between * (next - one));
    }
  }
  const [air, hz] = breath;
  if (air > 0) {
    const [hisses, through] = [
      noise(Math.round(hertz)),
      filterOf('band', rate),
    ];
    const force = air * Math.sqrt(players.length) * 3;
    for (let i = 0; i < samples.length; i += 1) {
      const t = i / rate;
      const puff = 1 + 2.5 * Math.exp((-3 * t) / speaks);
      const spoken = 1 - Math.exp((-8 * t) / speaks);
      samples[i] =
        (samples[i] ?? 0) + force * puff * spoken * through(hisses(), hz, 1.4);
    }
  }
  return samples;
}
