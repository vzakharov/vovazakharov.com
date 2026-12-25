import type { Rolls } from '@/arcade/shared/rolls';
import type { Design, Happening, KindId } from '@/arcade/entities/game';

import { babble, speakerOf, spoken } from '../../chip';
import type { Samples } from './deck';
import { conductEffects } from './effects';
import { musicOn } from './music';
import type { Rig } from './rig';
import { tapeOf } from './tape';

/** What a machine calls out with. */
type Figure = 'coin' | 'start' | 'won' | 'tune' | 'play' | 'says';

/** Seconds of its tune that a machine lets go of at once. */
const TUNED = 4.2;

/** How a machine calls to whoever passes, as a function of the shared clock. */
export type Calls = {
  /** Seconds from one call to the next, and to the first one of all. */
  every: number;
  first: number;
  /** What the `nth` call sounds like at `rate`. */
  figure: (nth: number, rate: number) => Samples;
};

/** A figure of the machine's music, `seconds` long at most. */
function performed(
  rig: Rig,
  figure: 'coin' | 'start' | 'won' | 'tune',
  rate: number,
): Samples {
  const tape = tapeOf(rate);
  const music = musicOn(rig, tape);
  const still = { stirred: 0.3, pressed: 0, up: 0, beat: null };
  if (figure === 'tune') music.rest(0);
  else music.jingle([figure], { goesOn: false });
  for (let at = 0; at < TUNED; at += 0.1) {
    tape.wind(at);
    music.goOn(still);
  }
  // What is still to come of the tune is cut where it stands.
  tape.wind(TUNED);
  tape.stop();
  return tape.mixed(TUNED + 0.1);
}

/** A moment of somebody's play: a deed or two, and what came of them. */
function overheard(
  rig: Rig,
  design: Design,
  rolls: Rolls,
  rate: number,
): Samples {
  const tape = tapeOf(rate);
  const sound = conductEffects(rig, tape);
  const kinds = design.kinds.flatMap(({ role }, kind) =>
    role === 'quarry' || role === 'foe' || role === 'changed' ? [kind] : [],
  );
  const what: Array<readonly [Happening, KindId]> = [];
  const times = rolls.whole('times', 2, 4);
  for (let n = 0; n < times; n += 1) {
    what.push([design.deed === null ? 'score' : 'deed', 0]);
  }
  if (kinds.length > 0) what.push(['end', rolls.among('kind', kinds)]);
  what.push(['tally', kinds[0] ?? 0]);
  let at = 0;
  for (const [n, happened] of what.entries()) {
    tape.wind(at);
    sound(new Map([['', happened]]), rolls.share('progress'));
    at += n < times - 1 ? 0.16 : 0.34;
  }
  return tape.mixed(at + 0.6);
}

/** The calls of `rig`'s machine by dice, `name` being what it says, where it speaks. */
export function callsOf(
  rig: Rig,
  design: Design,
  name: string | undefined,
  rolls: Rolls,
): Calls {
  const { chip } = rig;
  const own = rolls
    .shuffled<Figure>('figures', [
      'coin',
      'start',
      'won',
      'tune',
      'tune',
      'play',
      'play',
    ])
    .slice(0, 3);
  const figures: Figure[] = chip.talks
    ? ['says', ...own.slice(1), 'says']
    : own;
  const speaker = speakerOf(rolls.under('speaker'));
  const said = name ?? babble(rolls.under('babble'));
  const kept = new Map<string, Samples>();
  const made = (figure: Figure, nth: number, rate: number): Samples => {
    if (figure === 'says') {
      return rig.said(spoken(chip, speaker, said, rate), rate);
    }
    return figure === 'play'
      ? overheard(rig, design, rolls.under(`play/${String(nth % 3)}`), rate)
      : performed(rig, figure, rate);
  };
  const every = 19 + 26 * rolls.share('every');
  return {
    every,
    first: every * rolls.share('first'),
    figure: (nth, rate) => {
      const figure = rolls.among(`figure/${String(nth)}`, figures);
      const key = `${figure}/${figure === 'play' ? String(nth % 3) : ''}/${String(rate)}`;
      const samples = kept.get(key) ?? made(figure, nth, rate);
      kept.set(key, samples);
      return samples;
    },
  };
}
