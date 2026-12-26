/**
 * Tapes what machines sound like into WAVs under `tmp/listen/`, and prints what
 * can be said of each without hearing it: a play by a beginner, or the tune by
 * itself, or what a machine calls out.
 *
 *     npx tsx src/arcade/scripts/listen.ts 1..12 [--what play|tune|calls] [--seconds 40]
 *     npx tsx src/arcade/scripts/listen.ts "outlast against traps in caves #7"
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { rollsOf } from '@/arcade/shared/rolls';
import { readSentence } from '@/arcade/entities/game';
import { onTape, type SoundOf } from '@/arcade/features/sound';
import { holdingOf } from '@/arcade/widgets/machine';

import { measured } from './lib/measures';
import { callsTaped, playTaped, type Reel, tuneTaped } from './lib/taping';

import { wavOf } from '@/kernel/scripts/lib/wav';

const OUT = 'tmp/listen';

const TAPINGS: Record<string, (machine: SoundOf, reel: Reel) => Float32Array> =
  {
    play: (machine, reel) => playTaped(machine, reel).samples,
    tune: tuneTaped,
    calls: callsTaped,
  };

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    what: { type: 'string', default: 'play' },
    seconds: { type: 'string', default: '40' },
    rate: { type: 'string', default: '44100' },
  },
});

/** The sentences asked for: one by one, or the numbers from one to another. */
function sentencesOf(asked: string): string[] {
  const [, from, to] = /^(\d+)(?:\.\.(\d+))?$/u.exec(asked) ?? [];
  if (from === undefined) return [asked];
  const first = Number(from);
  const count = Number(to ?? from) - first + 1;
  return Array.from({ length: count }, (_, n) => `#${String(first + n)}`);
}

function machineOf(sentence: string): SoundOf {
  const holding = holdingOf(sentence);
  if (!('game' in holding)) {
    throw new Error(`No game: ${sentence}, ${JSON.stringify(holding)}`);
  }
  const { design, words } = holding;
  const { number } = readSentence(sentence);
  return { design, rolls: rollsOf(number).under('sound'), name: words.title };
}

const way = TAPINGS[values.what];
if (way === undefined) {
  throw new Error(`None of ${Object.keys(TAPINGS).join(', ')}: ${values.what}`);
}
const reel = {
  seconds: Number(values.seconds),
  sampleRate: Number(values.rate),
};
mkdirSync(OUT, { recursive: true });
const asked = positionals.length === 0 ? ['1..6'] : positionals;
for (const sentence of asked.flatMap((one) => sentencesOf(one))) {
  const machine = machineOf(sentence);
  const samples = way(machine, reel);
  const { score, chip } = onTape(machine, reel.sampleRate).rig;
  const name = sentence.replaceAll(/\W+/gu, '-').replace(/^-/u, '');
  const file = `${OUT}/${name}-${values.what}.wav`;
  writeFileSync(file, wavOf([samples], reel.sampleRate));
  const { peakLevel, rms, loudest, silence, brightness, bias } = measured(
    samples,
    reel.sampleRate,
  );
  const said = [
    file,
    [chip.board, score.kind, score.mode, score.metre].join(' '),
    `peak ${peakLevel.toFixed(1)} dB`,
    `rms ${rms.toFixed(1)} dB, ${loudest.toFixed(1)} at its loudest`,
    `silent ${(100 * silence).toFixed(0)}%`,
    `about ${brightness.toFixed(0)} Hz`,
    `off its rest by ${bias.toFixed(4)}`,
  ];
  process.stdout.write(`${said.join('; ')}\n`);
}
