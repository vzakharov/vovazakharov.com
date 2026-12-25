import type { Design } from '../../../design';
import type { Cast } from '../../casting';
import { chainTold } from '../../chain';
import { type CardLine, tellerOf, type Told } from '../../lines';
import type { Speaker } from '../../speech';
import { perilsTold } from './perils';
import { slopesTold } from './slopes';
import { twistsTold } from './twists';

/** How many lines there is room for beside the screen. */
const MOST_LINES = 5;

/**
 * How a design is played: from the hand, and the way things fall about it, to
 * what wins the round, then what to fear, then what is odd. Where there is more to say than room, what the player
 * would find out soonest without being told is left out.
 */
export function cardOf(
  design: Design,
  cast: Cast,
  speaker: Speaker,
): readonly CardLine[] {
  const teller = tellerOf(design, cast, speaker);
  const needs = new Map<string, Told>();
  const [first, ...links] = chainTold(teller);
  for (const line of [
    ...(first === undefined ? [] : [first]),
    ...slopesTold(teller),
    ...links,
    ...perilsTold(teller),
    ...twistsTold(teller),
  ]) {
    const { need = 0 } = needs.get(line.says) ?? {};
    needs.set(line.says, { ...line, need: Math.max(need, line.need) });
  }
  const told = [...needs.values()];
  const kept = new Set(
    told.toSorted((one, other) => other.need - one.need).slice(0, MOST_LINES),
  );
  return told
    .filter((line) => kept.has(line))
    .map(({ shows, says }) => ({ shows, says }));
}
