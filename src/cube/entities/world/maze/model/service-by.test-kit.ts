import { METRO_FLOOR } from '../../metro';
import type { Service } from '../../train';
import type { RolledMaze } from './maze';

/** A room of the world players walk beside a line that has two ends. */
const BY_LINE = { n: METRO_FLOOR, x: 264_376n, y: 261_418n } as const;

/** That line, laid whole, its trains with it. */
export function serviceBy(rolled: RolledMaze): Service {
  for (let asked = 0; asked < 1000; asked += 1) {
    const service = rolled
      .servicesBy(BY_LINE)
      .find(({ table }) => !table.isCircle);
    if (service !== undefined) return service;
  }
  throw new Error('No line by there');
}
