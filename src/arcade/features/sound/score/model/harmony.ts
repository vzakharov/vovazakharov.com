import type { Rolls } from '@/arcade/shared/rolls';

import { isSound, roundTo, type Scale } from '../lib/scale';

/** How a chord likes to go to another, by how many degrees its root rises. */
const ROOT_MOVES = [0, 2, 1, 5, 2.5, 3, 2.5] as const;

/** What a phrase comes to rest on: home, or the chord that wants to go there. */
export type Rest = 'home' | 'open';

type ChordsOfParams = { opensOn: number; rest: Rest };

/**
 * The roots of `bars` chords, a bar each, from `first` to a rest; the one
 * before home leads there.
 */
export function chordsOf(
  scale: Scale,
  bars: number,
  { opensOn: first, rest }: ChordsOfParams,
  rolls: Rolls,
): number[] {
  const { leads } = scale.mode;
  const sound = [0, 1, 2, 3, 4, 5, 6].filter((root) => isSound(scale, root));
  const ends = rest === 'home' ? [leads, 0] : [leads];
  const roots = [first];
  while (roots.length < bars - ends.length) {
    const last = roots.at(-1) ?? 0;
    const next = ends[0] ?? 0;
    const isLast = roots.length === bars - ends.length - 1;
    roots.push(
      rolls.weighed(
        `root/${String(roots.length)}`,
        sound.map(
          (root) =>
            [
              root,
              0.1 +
                (ROOT_MOVES[roundTo(root - last, 7)] ?? 0) *
                  (isLast
                    ? 0.3 + (ROOT_MOVES[roundTo(next - root, 7)] ?? 0)
                    : 1),
            ] as const,
        ),
      ),
    );
  }
  return [...roots, ...ends].slice(0, bars);
}
