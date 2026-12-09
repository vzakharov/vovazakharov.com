import { type Pen, STAGE } from '@/clip/shared/ink';
import type { Drawing } from '@/clip/shared/timeline';
import { cardboardSun } from '@/clip/entities/meadow';

// «не сдох-нуть бы от»: each syllable's onset, from the score's words.ts, with
// «нуть» read off the vocal stem's envelope, which dips between it and «сдох».
// «счастья» is the meadow's burst.
const SYLLABLES = [43.68, 43.88, 44.1, 44.4, 44.68] as const;

// The sun's size on each syllable, its scale against the meadow's own: the
// last all but fills the height before the meadow slams in.
const SIZES = [0.9, 1.3, 1.95, 2.8, 4] as const;

// How long a sun's landing takes, from oversized to set, in seconds, and how
// far oversized it lands.
const LANDS = 0.07;
const SWELL = 0.3;

/** The sun for the syllable sung latest, landing as the break's words do. */
function sunAt(pen: Pen, n: number, since: number): void {
  const size = SIZES[Math.min(n, SIZES.length - 1)] ?? 1;
  const swell = SWELL * Math.max(0, 1 - since / LANDS);
  const grin = n / (SYLLABLES.length - 1);
  cardboardSun(pen, {
    x: STAGE.width / 2,
    y: STAGE.height / 2,
    scale: size * (1 + swell),
    smile: 0.6 + 1.2 * grin,
    bob: 0,
    seed: 40 + n,
  });
}

/**
 * Black, and one sun on it a syllable of «не сдохнуть бы от», each larger
 * than the last and grinning wider, staring straight out: the story's break
 * before the meadow, in place of the film's words on the cross.
 */
export const syllableSuns: Drawing = (pen) => {
  const { playhead } = pen;
  const n = SYLLABLES.findLastIndex((onset) => playhead >= onset);
  if (n === -1) return;
  sunAt(pen, n, playhead - (SYLLABLES[n] ?? playhead));
};
