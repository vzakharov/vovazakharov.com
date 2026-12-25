/**
 * How absorbed the player is by the game before them: 0 for an eye that takes
 * in the room, 1 for one that has stopped noticing what it looks through. It
 * is the eye's own, like its adaptation: only a lens reads it.
 */
export type Absorption = {
  level: number;
  /** How fast `level` is changing, a second. */
  going: number;
  /** The lives the player had left when last looked at; null outside a play. */
  lives: number | null;
  /** Seconds since a life lost brought some of the room back; null once that has passed. */
  jolted: number | null;
};

/** What somebody sitting at a machine attends to: the play in their hands by its `lives`, null for one they only watch. */
export type Heed = { lives: number | null };

/** How far watching a machine play itself takes the eye. */
const WATCHING = 0.35;

/** How fast the room goes, a second, and how fast it comes back. */
const GOES = 1.2;
const RETURNS = 0.75;

/** How much of the room a lost life brings back, and for how many seconds. */
const JOLT = 0.28;
const JOLT_LASTS = 1.3;

export const UNABSORBED: Absorption = {
  level: 0,
  going: 0,
  lives: null,
  jolted: null,
};

/** `was`, `seconds` on, for an eye at `heed`, null away from any machine; `isStill` for a player whom nothing should jolt. */
export function absorbedOn(
  was: Absorption,
  heed: Heed | null,
  seconds: number,
  isStill = false,
): Absorption {
  const target = heed === null ? 0 : heed.lives === null ? WATCHING : 1;
  // A critically damped spring, exact for any step: it sets off and arrives
  // with no corner in it, whatever the frame rate.
  const rate = target > was.level ? GOES : RETURNS;
  const off = was.level - target;
  const pull = (was.going + rate * off) * seconds;
  const fading = Math.exp(-rate * seconds);
  const lives = heed?.lives ?? null;
  const isHurt = lives !== null && was.lives !== null && lives < was.lives;
  const jolted = was.jolted === null ? null : was.jolted + seconds;
  const isJolting = jolted !== null && jolted < JOLT_LASTS;
  return {
    level: Math.min(1, Math.max(0, target + (off + pull) * fading)),
    going: (was.going - rate * pull) * fading,
    lives,
    jolted: isJolting ? jolted : isHurt && !isStill ? 0 : null,
  };
}

/** How absorbed a lens is to take the player for, what a lost life takes off it included. */
export function absorbedNow({ level, jolted }: Absorption): number {
  if (jolted === null) return level;
  const part = jolted / JOLT_LASTS;
  return level * (1 - JOLT * (4 * part * (1 - part)) ** 2);
}

/** How absorbed somebody is `seconds` into a play they lose no life of. */
export const absorbedAfter = (seconds: number): number =>
  absorbedNow(absorbedOn(UNABSORBED, { lives: 1 }, seconds));
