import assert from 'node:assert/strict';
import { it } from 'node:test';

import { PEN_KINDS } from '@/cube/shared/backend-protocol';
import { themeOf } from '@/cube/entities/theme';
import {
  DEEPEST_FLOOR,
  maze,
  mazeDoored,
  planted,
  settingOf,
  traits,
} from '@/cube/entities/world';

import { penIn } from './pen';

/** The first floor whose corner of `ACROSS` rooms a side is all there. */
const FIRST = 7;
const ACROSS = 40;

const walls = mazeDoored(maze(planted.seed));
const rolled = traits(planted.seed);

// They cost the same, so none may be much harder to come by. A floor's things
// move these counts as much as the pens' own odds do.
it('leaves the four kinds of pen about as common over all floors', () => {
  const kinds = Array.from(
    { length: DEEPEST_FLOOR - FIRST + 1 },
    (_, floor) => FIRST + floor,
  ).flatMap((n) => {
    const theme = themeOf(n);
    return Array.from({ length: ACROSS ** 2 }, (_, at) => {
      const [x, y] = [at % ACROSS, Math.floor(at / ACROSS)].map(BigInt);
      const room = { n, x: x ?? 0n, y: y ?? 0n };
      const setting = settingOf(walls, rolled, room, null);
      return penIn(setting, null, theme)?.kind;
    });
  });
  const counts = PEN_KINDS.map(
    (kind) => kinds.filter((each) => each === kind).length,
  );
  const said = PEN_KINDS.map((kind, i) => `${kind} ${String(counts[i])}`);
  assert.ok(
    Math.max(...counts) < 1.35 * Math.min(...counts),
    `Of ${String(kinds.length)} rooms: ${said.join(', ')}`,
  );
});
