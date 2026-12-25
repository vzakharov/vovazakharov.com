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
 * How a design is played: what the hand does, which way things fall, what wins
 * the round, what to fear, what is odd. Past `MOST_LINES`, what a player would
 * soonest find out untold is left out.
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
