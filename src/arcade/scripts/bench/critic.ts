/** The critic at work, in a worker of its own. */
import {
  compile,
  complete,
  invent,
  judge,
  readSentence,
  spell,
  tune,
} from '@/arcade/entities/game';
import { rollsOf } from '@/arcade/shared/rolls';

import { type Answer, type Ask, CRITIC_SEED } from './asks';

const say = (answer: Answer): void => {
  globalThis.postMessage(answer);
};

function judged(text: string): void {
  const { said, number, heat } = readSentence(text);
  const rolls = rollsOf(number);
  const genome = complete(said, rolls);
  const design = 'gene' in genome ? null : compile(genome, rolls, heat);
  const verdict = design === null ? null : judge(design, CRITIC_SEED);
  say({ to: 'judge', text, verdict });
}

function rolled(from: number): void {
  let binned = 0;
  for (let nth = from; ; nth += 1) {
    const number = String(nth);
    const rolls = rollsOf(number);
    const genome = invent(rolls);
    const tuned = genome === null ? null : tune(genome, rolls, CRITIC_SEED);
    if (genome !== null && tuned?.verdict.fault === null) {
      const { heat, verdict } = tuned;
      say({ to: 'roll', text: spell(genome, { number, heat }), verdict });
      return;
    }
    binned += 1;
    say({ to: 'binned', count: binned });
  }
}

globalThis.addEventListener('message', ({ data }: MessageEvent<Ask>) => {
  if (data.ask === 'judge') judged(data.text);
  else rolled(data.from);
});
