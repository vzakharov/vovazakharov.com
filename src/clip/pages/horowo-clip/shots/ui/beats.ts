import type { Ranged } from '@/kernel/shared/typings';

import { beatSeconds, type Section } from '@/clip/shared/score';

/**
 * The span from beat `from` to beat `to` of `section`, counted from its
 * opening bar line; a fraction lands between beats.
 */
export const beatsOf = (section: Section, from: number, to: number): Ranged => {
  const beat = beatSeconds(section);
  return { from: section.from + from * beat, to: section.from + to * beat };
};
