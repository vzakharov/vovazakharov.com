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

const walls = mazeDoored(maze(planted));
const rolled = traits(planted.seed);

// They cost the same, so none may be much harder to come by, but for the
// lipstick, a rarity. A floor's things move these counts as much as the pens'
// own odds do.
it('leaves the kinds of pen about as common over all floors, and few lipsticks', () => {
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
  const countOf = (kind: (typeof PEN_KINDS)[number]): number =>
    kinds.filter((each) => each === kind).length;
  const said = PEN_KINDS.map((kind) => `${kind} ${String(countOf(kind))}`);
  const all = `Of ${String(kinds.length)} rooms: ${said.join(', ')}`;
  const common = PEN_KINDS.filter((kind) => kind !== 'lipstick').map((kind) =>
    countOf(kind),
  );
  assert.ok(Math.max(...common) < 1.3 * Math.min(...common), all);
  const lipsticks = countOf('lipstick');
  assert.ok(lipsticks > 20 && lipsticks < Math.min(...common) / 3, all);
});
