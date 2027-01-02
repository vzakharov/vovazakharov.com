import { pathHash, roll, rollWith } from '@/dice/shared/roll';

/** How many ways the sheet is out of order; before them comes the one it is whole. */
const BROKEN = 5;

/** How many frames the sheet has. */
export const SHEET_FRAMES = BROKEN + 1;

/** How long a frame stays, in milliseconds. */
const TICK = 90;

/** How many strips across a broken frame is torn in, and how many crumbs of one it has dropped elsewhere. */
const TORN = { strips: 9, crumbs: 7 };

/** How often a sheet is whole, and a strip of a broken one is off. */
const [WHOLE, OFF] = [0.6, 0.45];

const rolls = rollWith(
  roll.struct({
    frame: roll.over(
      roll.key({ nth: roll.int, tick: roll.int }),
      roll.struct({
        whole: roll.uniform(0, 1),
        broken: roll.uniform(1, SHEET_FRAMES),
      }),
    ),
    parted: roll.over(roll.key({ frame: roll.int }), roll.uniform(0.004, 0.02)),
    loaded: roll.over(roll.key({ frame: roll.int }), roll.uniform(0.05, 0.9)),
    strip: roll.over(
      roll.key({ frame: roll.int, strip: roll.int }),
      roll.struct({
        tall: roll.uniform(0.3, 1.7),
        off: roll.uniform(0, 1),
        by: roll.uniform(-0.12, 0.12),
      }),
    ),
    crumb: roll.over(
      roll.key({ frame: roll.int, crumb: roll.int }),
      roll.struct({
        across: roll.uniform(0, 0.95),
        down: roll.uniform(0, 0.95),
        wide: roll.uniform(0.02, 0.2),
        tall: roll.uniform(0.01, 0.05),
      }),
    ),
  }),
  (path) => pathHash('0')(`cube/unlaid/${path}`),
);

/** Which of its frames the instant `epochMs` is. */
export const tickAt = (epochMs: number): number => Math.floor(epochMs / TICK);

/** The frame the `nth` sheet shows at a `tick`: the whole one more often than not. */
export function frameAt(nth: number, tick: number): number {
  const { whole, broken } = rolls.frame.at({ nth, tick });
  return whole < WHOLE ? 0 : Math.floor(broken);
}

/** How a broken frame differs from the whole one, all of it in shares of the sheet. */
type Glitch = {
  /** How far its colours are parted. */
  parted: number;
  /** How much its bar says is loaded. */
  loaded: number;
  /** The strips it is torn in from the top down, each `by` how much it is off. */
  strips: ReadonlyArray<{ tall: number; by: number }>;
  crumbs: ReadonlyArray<{
    across: number;
    down: number;
    wide: number;
    tall: number;
  }>;
};

/** How far the bar has got on the whole sheet, for good. */
const STUCK_AT = 0.99;

/** What is wrong with `frame`. */
export function glitchOf(frame: number): Glitch {
  if (frame === 0) {
    const strips = [{ tall: 1, by: 0 }];
    return { parted: 0, loaded: STUCK_AT, strips, crumbs: [] };
  }
  const torn = Array.from({ length: TORN.strips }, (_, strip) =>
    rolls.strip.at({ frame, strip }),
  );
  const all = torn.reduce((sum, { tall }) => sum + tall, 0);
  return {
    parted: rolls.parted.at({ frame }),
    loaded: rolls.loaded.at({ frame }),
    strips: torn.map(({ tall, off, by }) => ({
      tall: tall / all,
      by: off < OFF ? by : 0,
    })),
    crumbs: Array.from({ length: TORN.crumbs }, (_, crumb) =>
      rolls.crumb.at({ frame, crumb }),
    ),
  };
}
