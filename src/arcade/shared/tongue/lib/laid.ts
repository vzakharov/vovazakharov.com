import type { WithRuns } from '../config/hand';

/** What is seen the other way round in a line that runs left. */
const FACING: Readonly<Record<string, string>> = {
  '(': ')',
  ')': '(',
  '<': '>',
  '>': '<',
};

/**
 * `line` from left to right as it lies on the glass, whichever way it runs: a
 * line that runs left is turned about, all but its numbers.
 */
export const laid = (line: string, runs: WithRuns['runs']): string =>
  runs === 'right'
    ? line
    : (line.match(/\d+(?:[.,:]\d+)*|./gu) ?? [])
        .toReversed()
        .map((piece) => FACING[piece] ?? piece)
        .join('');
