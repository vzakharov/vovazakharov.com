import type { Rolls } from '@/arcade/shared/rolls';

import {
  BOARD_WEIGHTS,
  type BoardName,
  type Part,
  type Shape,
  SOUND_BOARDS,
  type Wiring,
} from '../config/boards';
import type { Wave } from './track';

/** The box a machine's loudspeaker is in: what it lets out, and what it hums along with. */
export type Housing = {
  /** Hertz below which, and above which, little gets out. */
  lowCut: number;
  highCut: number;
  ring: { hz: number; q: number; gain: number };
};

/** One machine's sound hardware. */
export type Chip = Wiring & {
  board: BoardName;
  /** How often its registers are written, a second. */
  frameRate: number;
  waves: Record<Part, Wave>;
  housing: Housing;
  talks: boolean;
};

/** Levels in a table. */
const STAGES = 32;

/** One cycle of a few harmonics by dice, in the sixteen levels a table's memory has. */
function tableOf(rolls: Rolls): Wave {
  const most = rolls.whole('harmonics', 2, 9);
  const only = rolls.among('only', [1, 1, 2]);
  const falls = 0.4 + 1.1 * rolls.share('falls');
  const partials = Array.from({ length: most }, (_, n) => {
    const nth = 1 + n * only;
    const force = nth === 1 ? 1 : 0.35 + rolls.share(`force/${String(n)}`);
    return { nth, force: force / nth ** falls };
  });
  const cycle = Array.from({ length: STAGES }, (_, at) =>
    partials.reduce(
      (sum, { nth, force }) =>
        sum + force * Math.sin((2 * Math.PI * nth * (at + 0.5)) / STAGES),
      0,
    ),
  );
  const top = Math.max(...cycle.map((level) => Math.abs(level)));
  return {
    shape: 'table',
    levels: cycle.map((level) => Math.round((level / top) * 7.5) / 7.5),
  };
}

const jumbleOf = (rolls: Rolls): Wave => ({
  shape: 'table',
  levels: Array.from(
    { length: STAGES },
    (_, at) => rolls.whole(`jumble/${String(at)}`, 0, 15) / 7.5 - 1,
  ),
});

function waveOf(shape: Shape, rolls: Rolls): Wave {
  switch (shape) {
    case 'pulse':
    case 'stair':
    case 'noise': {
      return { shape };
    }
    case 'table': {
      return tableOf(rolls);
    }
    case 'jumble': {
      return jumbleOf(rolls);
    }
    case 'bell': {
      return {
        shape,
        ratio: rolls.weighed('ratio', [
          [1, 5],
          [2, 4],
          [3, 3],
          [0.5, 2],
          [4, 2],
          [3.5, 1],
        ]),
        feedback: rolls.among('feedback', [0, 0, 0.4, 0.9]),
      };
    }
    case 'soft': {
      return { shape: 'bell', ratio: 2, feedback: 0 };
    }
    default: {
      throw new TypeError(`Not a shape: ${String(shape satisfies never)}`);
    }
  }
}

function housingOf(rolls: Rolls): Housing {
  return {
    lowCut: 70 + 70 * rolls.share('low'),
    highCut: 4500 + 4500 * rolls.share('high'),
    ring: {
      hz: 260 * 2 ** (2 * rolls.share('ring')),
      q: 0.8 + 1.4 * rolls.share('q'),
      gain: 2 + 3 * rolls.share('gain'),
    },
  };
}

/** A sound board by dice. */
export function chipOf(rolls: Rolls): Chip {
  const board = rolls.weighed('board', BOARD_WEIGHTS);
  const { law, channels, shapes, talks } = SOUND_BOARDS[board];
  const wave = (part: Part): Wave => waveOf(shapes[part], rolls.under(part));
  return {
    board,
    law,
    channels,
    frameRate: rolls.happens('slow', 0.3) ? 50 : 60,
    waves: {
      lead: wave('lead'),
      chord: wave('chord'),
      bass: wave('bass'),
      drums: wave('drums'),
      tone: wave('tone'),
      burst: wave('burst'),
    },
    housing: housingOf(rolls.under('cabinet')),
    talks: rolls.happens('talks', talks),
  };
}
