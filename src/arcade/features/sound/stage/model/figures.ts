import type { Rolls } from '@/arcade/shared/rolls';
import type { Stepped } from '@/arcade/shared/steps';
import type { Design, Happening, KindId } from '@/arcade/entities/game';

import { babble, speakerOf, spoken } from '../../chip';
import type { Rig } from '../../rig';
import { conductEffects } from './effects';
import { musicOn } from './music';
import { type Put, tapeOf } from './tape';

/** What a machine calls out with. */
type Figure = 'coin' | 'start' | 'won' | 'tune' | 'play' | 'says';

/** Seconds of its tune that a machine lets go of at once, and of them that are made at a time. */
const TUNED = 4.2;
const EACH = 0.15;

/** What a call sounds like. */
export type Making = Stepped<readonly Put[]>;

/** How a machine calls to whoever passes, as a function of the shared clock. */
export type Calls = {
  /** Seconds from one call to the next, and to the first one of all. */
  period: number;
  callPhase: number;
  /** Makes the `nth` call. */
  figure: (nth: number) => Making;
};

/** A figure of the machine's music. */
function* performed(
  rig: Rig,
  figure: 'coin' | 'start' | 'won' | 'tune',
): Making {
  const tape = tapeOf(rig.sampleRate);
  const music = musicOn(rig, tape);
  const still = { stirred: 0.3, haste: 0, keyLift: 0, beat: null };
  if (figure === 'tune') music.rest(0);
  else music.jingle([figure], { goesOn: false });
  for (let at = 0; at < TUNED; at += EACH) {
    tape.wind(at);
    music.goOn(still);
    yield;
  }
  // What is still to come of the tune is cut where it stands.
  tape.wind(TUNED);
  tape.stop();
  return tape.puts;
}

/** A moment of somebody's play: the button a few times, and what came of it. */
function* overheard(rig: Rig, design: Design, rolls: Rolls): Making {
  const tape = tapeOf(rig.sampleRate);
  const sound = conductEffects(rig, tape);
  const kinds = design.kinds.flatMap(({ role }, kind) =>
    role === 'quarry' || role === 'foe' || role === 'changed' ? [kind] : [],
  );
  const kind = kinds.length === 0 ? 0 : rolls.among('kind', kinds);
  const times = rolls.whole('times', 2, 4);
  const told: ReadonlyArray<readonly [Happening, KindId]> = [
    ...Array.from(
      { length: times },
      () => [design.deed === null ? 'score' : 'deed', 0] as const,
    ),
    ['end', kind],
    ['tally', kind],
  ];
  let at = 0;
  for (const [n, happened] of told.entries()) {
    tape.wind(at);
    sound([happened], rolls.share('progress'));
    at += n < times - 1 ? 0.16 : 0.34;
    yield;
  }
  return tape.puts;
}

/** The calls of the machine that `rigged` makes the rig of, by dice, `name` being what it says, where it speaks. */
export function callsOf(
  rigged: () => Stepped<Rig>,
  design: Design,
  name: string | undefined,
  rolls: Rolls,
): Calls {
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
  const speaker = speakerOf(rolls.under('speaker'));
  const says = name ?? babble(rolls.under('babble'));

  function* made(nth: number): Making {
    const rig = yield* rigged();
    const { chip, sampleRate: rate, said } = rig;
    const figures: Figure[] = chip.talks
      ? ['says', ...own.slice(1), 'says']
      : own;
    const figure = rolls.among(`figure/${String(nth)}`, figures);
    if (figure === 'says') {
      const spelt = yield* spoken(chip, speaker, says, rate);
      yield;
      const samples = said(spelt);
      return [{ samples, startsAt: 0, endsAt: Number.POSITIVE_INFINITY }];
    }
    return yield* figure === 'play'
      ? overheard(rig, design, rolls.under(`play/${String(nth % 3)}`))
      : performed(rig, figure);
  }
  const period = 19 + 26 * rolls.share('every');
  return { period, callPhase: period * rolls.share('first'), figure: made };
}
