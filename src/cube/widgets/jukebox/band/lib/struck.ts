import { filterOf, noise } from '@/sound/shared/signal';

import { bodyAt } from './bodies';
import type { Struck } from './kinds';

/** A note of `voice` at `hertz`, left to ring for `seconds`. */
export function struckNote(
  { partials, body, knock, trembles, drive }: Struck,
  hertz: number,
  seconds: number,
  rate: number,
): Float32Array {
  const samples = new Float32Array(Math.ceil(seconds * rate));
  for (const [ratio, loud, rings] of partials(hertz)) {
    const hz = hertz * ratio;
    if (hz > rate * 0.42) continue;
    const force = loud * bodyAt(body, hz);
    const fades = 10 ** (-3 / (rings * rate));
    const turn = (2 * Math.PI * hz) / rate;
    const [back, again] = [2 * fades * Math.cos(turn), fades * fades];
    let last = 0;
    let now = force * fades * Math.sin(turn);
    const until = Math.min(samples.length, Math.ceil(rings * 1.2 * rate));
    for (let i = 1; i < until; i += 1) {
      samples[i] = (samples[i] ?? 0) + now;
      const next = back * now - again * last;
      last = now;
      now = next;
    }
  }
  const [knocks, knockHz, knockLasts] = knock;
  if (knocks > 0) {
    const [hits, through] = [
      noise(Math.round(hertz * 7)),
      filterOf('band', rate),
    ];
    const until = Math.min(samples.length, Math.ceil(knockLasts * 7 * rate));
    for (let i = 0; i < until; i += 1) {
      const fades = Math.exp(-i / (knockLasts * rate));
      samples[i] =
        (samples[i] ?? 0) + 4 * knocks * fades * through(hits(), knockHz, 0.9);
    }
  }
  if (drive !== undefined) {
    const lean = 0.12 * drive;
    for (let i = 0; i < samples.length; i += 1) {
      const pushed = drive * (samples[i] ?? 0);
      samples[i] = (Math.tanh(pushed + lean) - Math.tanh(lean)) / drive;
    }
  }
  if (trembles !== undefined) {
    const [hz, deep] = trembles;
    for (let i = 0; i < samples.length; i += 1) {
      const sway = 0.5 - 0.5 * Math.cos((2 * Math.PI * hz * i) / rate);
      samples[i] = (samples[i] ?? 0) * (1 - deep * sway);
    }
  }
  return samples;
}
