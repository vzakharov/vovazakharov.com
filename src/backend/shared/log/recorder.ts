import type { Sink } from './logger';

/** A sink keeping every line it is given, for tests. */
export function recorder(): { sink: Sink; lines: object[] } {
  const lines: object[] = [];
  const keep = (line: object): void => {
    lines.push(line);
  };
  return { sink: { info: keep, warn: keep, error: keep }, lines };
}
