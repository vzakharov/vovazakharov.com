import type { Input } from './step';

/**
 * A match drawn along a striker: how far of late, rightward and upward, in
 * the radians the same hand would have turned the eye by; and, struck by the
 * key, for how many seconds the key's own stroke has gone on.
 */
export type Stroke = {
  drawn: readonly [right: number, up: number];
  keyed: number | null;
};

export const UNDRAWN: Stroke = { drawn: [0, 0], keyed: null };

/**
 * How far a match is drawn, in radians of the hand's turning, before it
 * catches: 100 pixels of a locked mouse, 42 of a finger.
 */
export const CATCHES_AT = 0.25;

/**
 * Seconds in which a match forgets a stroke by a factor of e. A hand slower
 * than `CATCHES_AT` over this never lights one, however far it goes.
 */
const FORGETS = 0.12;

/** How much of the way to catching a match starts to rasp and spark. */
const RASPS = 0.35;

/** The key's stroke: which way it goes, and how many seconds it takes. */
const KEYED = { way: [0.8, 0.6], takes: 0.18 } as const;

/** How far along its way to catching a stroke is, 1 where it lights the match. */
export const strokeOf = ({ drawn }: Stroke): number =>
  Math.hypot(...drawn) / CATCHES_AT;

export const hasCaught = (stroke: Stroke): boolean => strokeOf(stroke) >= 1;

export const isRasping = (stroke: Stroke): boolean => strokeOf(stroke) > RASPS;

/** `stroke` after `dt` seconds of `input`'s turning, or of the key's own stroke. */
export function stroked(
  { drawn: [right, up], keyed }: Stroke,
  input: Input,
  dt: number,
): Stroke {
  if (keyed !== null || input.use) {
    const spent = (keyed ?? 0) + dt;
    // A hair past catching, which rounding may not take away.
    const share = Math.min(1.001, spent / KEYED.takes) * CATCHES_AT;
    const [x, y] = KEYED.way;
    return { drawn: [x * share, y * share], keyed: spent };
  }
  const kept = Math.exp(-dt / FORGETS);
  return {
    drawn: [right * kept + input.yawBy, up * kept + input.elevationBy],
    keyed: null,
  };
}
