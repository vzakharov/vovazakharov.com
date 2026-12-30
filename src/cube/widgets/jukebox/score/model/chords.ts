import type { Rolls } from '@/arcade/shared/rolls';
import {
  chordsOf,
  isSound,
  pitchAt,
  type Roots,
  type Scale,
} from '@/arcade/entities/theme';

import {
  CHORD_COLOURS,
  type ChordColour,
  HARMONIES,
  type Harmonised,
  type Harmony,
} from '../../songs';

/** Semitones over its root that a colour's own notes have to be, for it not to sour a chord. */
const SWEET: Partial<Record<number, readonly number[]>> = {
  3: [5],
  5: [9],
  6: [9, 10, 11],
  8: [14],
};

/** The notes of the chord on `root`, in semitones from the lowest, those that would sour it left out. */
export function chordAt(
  scale: Scale,
  root: number,
  colour: ChordColour,
): number[] {
  const low = pitchAt(scale, root);
  const tones = CHORD_COLOURS[colour].flatMap((over) => {
    const pitch = pitchAt(scale, root + over);
    const sweet = SWEET[over];
    return sweet === undefined || sweet.includes(pitch - low) ? [pitch] : [];
  });
  return tones.length < 2 ? [low, low + 7] : tones;
}

/** How many bars either half of a song's theme is. */
const EIGHT = 8;

/** The degree nearest in kind to `root` that has a true fifth in its mode. */
const settledFor = (scale: Scale, root: number): number =>
  [0, 2, -2, 3, 1, -1]
    .map((off) => (root + off + 7) % 7)
    .find((degree) => isSound(scale, degree)) ?? 0;

/** `roots` said over again until eight bars are full. */
const eightOf = (scale: Scale, roots: readonly number[]): number[] =>
  Array.from({ length: EIGHT }, (_, n) =>
    settledFor(scale, roots[n % roots.length] ?? 0),
  );

/** The chords under a song's two tunes: its harmony's, moved off any degree that has no true fifth in its mode. */
export const rootsBy =
  ({ harmony }: Harmonised, scale: Scale) =>
  (rolls: Rolls): Roots => {
    const { tells, leaves }: Harmony = HARMONIES[harmony];
    const four = (name: string, opensOn: number, rest: 'home' | 'open') =>
      chordsOf(scale, 4, { opensOn, rest }, rolls.under(name));
    const away = [3, 5, 2, 4].filter((root) => isSound(scale, root));
    const from = away.length === 0 ? 0 : rolls.among('away', away);
    return {
      tells:
        tells === null
          ? [...four('outward', 0, 'open'), ...four('homeward', 0, 'home')]
          : eightOf(scale, rolls.among('tells', tells)),
      leaves:
        leaves === null
          ? [...four('leaving', from, 'open'), ...four('back', from, 'open')]
          : eightOf(scale, rolls.among('leaves', leaves)),
    };
  };
