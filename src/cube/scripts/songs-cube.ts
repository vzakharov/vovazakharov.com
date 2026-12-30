/**
 * The jukebox's test bench: plays the songs of a night to files, a stereo WAV
 * and a spectrogram for each, with what kind of music it is and how loud
 * printed and written beside them.
 *
 *   pnpm songs:cube                  # night 1's first six, into tmp/cube/songs/
 *   pnpm songs:cube --night 7
 *   pnpm songs:cube --songs 2 --out some/dir
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { type Song, songsOf, tapeOf } from '@/cube/widgets/jukebox';

import { spectrogramPicture } from './lib/picture';
import { levelOf, spectrogramOf } from './lib/spectrum';

import { flag } from '@/kernel/scripts/lib/argv';
import { pngOf } from '@/kernel/scripts/lib/png';
import { say } from '@/kernel/scripts/lib/say';
import { wavOf } from '@/kernel/scripts/lib/wav';

const RATE = 44_100;
/** Seconds a song lasts, about, where nobody dances to it. */
const LASTS = 125;
/** Seconds after a song's end that its last notes are still heard. */
const TAIL = 3;

/** What `song` is and how loud it came out, in a line. */
function told(
  { groove, harmony, mode, players, bars, from, to }: Song,
  samples: Float32Array,
): string {
  const { rms, peak } = levelOf(samples);
  const band = Object.values(players).join(', ');
  return `${groove}, ${harmony} in ${mode}, ${String(bars)} bars in ${(to - from).toFixed(0)} s, by ${band}: ${rms.toFixed(1)} dBFS rms, peak ${peak.toFixed(1)}`;
}

const night = flag('night') ?? '1';
const count = Number(flag('songs') ?? '6');
const out = flag('out') ?? 'tmp/cube/songs';
mkdirSync(out, { recursive: true });
const report: string[] = [];
const slots = [{ from: 0, to: LASTS * count }];
for (const [nth, song] of songsOf(slots, night).entries()) {
  const long = Math.ceil((song.to - song.from + TAIL) * RATE);
  const [left, right] = tapeOf(song, RATE)(0, long);
  const name = `${night}-${String(nth + 1)}-${song.groove.replaceAll(' ', '-')}`;
  writeFileSync(path.join(out, `${name}.wav`), wavOf([left, right], RATE));
  const both = left.map((sample, i) => (sample + (right[i] ?? 0)) / 2);
  writeFileSync(
    path.join(out, `${name}-spectrum.png`),
    pngOf(spectrogramPicture(spectrogramOf(both, RATE), 1200, 420)),
  );
  const line = `- ${name}: ${told(song, both)}`;
  report.push(line);
  say(line);
}
writeFileSync(path.join(out, 'report.md'), `${report.join('\n')}\n`);
