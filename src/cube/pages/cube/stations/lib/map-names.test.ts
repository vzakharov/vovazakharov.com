import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Dot, mapNames, type Ruled } from './map-names';

const SHEET = [0, 0, 1000, 600] as const;
/** Letters as wide as the capitals are high. */
const measure = (text: string): number => text.length;
const dot = (name: string, x: number, y: number): Dot => ({
  name,
  x,
  y,
  isOfLine: true,
  isNamed: true,
  radius: 10,
});
/** A line down the middle of the sheet. */
const LINE: Ruled = {
  isOfLine: true,
  between: [
    { x: 500, y: 0 },
    { x: 500, y: 600 },
  ],
};
const named = (
  dots: readonly Dot[],
  lines: readonly Ruled[] = [LINE],
): ReturnType<typeof mapNames> =>
  mapNames({ sheet: SHEET, dots, lines, lineThick: 10, measure });
const textsOf = (names: ReturnType<typeof mapNames>): string[] =>
  names.map(({ written }) => written.map(({ text }) => text).join(' '));

describe('the names on a map', () => {
  it('go beside their marks, clear of the line and on the sheet', () => {
    const names = named([
      dot('Hezcod Park', 500, 300),
      dot('Yorbip Square', 500, 590),
    ]);
    assert.equal(names.length, 2);
    for (const { written } of names) {
      for (const { text, x, y } of written) {
        assert.ok(x > 505 || x + measure(text) * 23 < 495);
        assert.ok(y > 0 && y <= 600);
      }
    }
  });

  it('are smaller where their line’s would not all fit, and all there', () => {
    const few = named([dot('Hezcod Park', 500, 300)]);
    const many = named(
      Array.from({ length: 20 }, (_, nth) =>
        dot(`Hezcod ${String(nth)}`, 500, 20 + nth * 29),
      ),
    );
    assert.equal(few[0]?.capital, 23);
    assert.ok(many.every(({ capital }) => capital < 23));
    assert.equal(many.length, 20);
  });

  it('go in two rows rather than across another line', () => {
    const east: Ruled = {
      isOfLine: false,
      between: [
        { x: 700, y: 0 },
        { x: 700, y: 600 },
      ],
    };
    const mark = dot('Hezcod Park', 500, 300);
    const below = dot('Yorbip Square', 500, 370);
    const rowsBy = (lines: readonly Ruled[]): number | undefined =>
      named([mark, below], lines)[0]?.written.length;
    assert.equal(rowsBy([LINE]), 1);
    assert.equal(rowsBy([LINE, east]), 2);
  });

  it('are smaller for another line’s station than for its own', () => {
    const own = dot('Hezcod Park', 500, 300);
    const apart = { ...dot('Duknem End', 800, 300), isOfLine: false };
    const [other, mine] = named([own, apart]);
    assert.ok(other !== undefined && mine !== undefined);
    assert.ok(mine.isOfLine && !other.isOfLine);
    assert.ok(other.capital < mine.capital);
  });

  it('leave a mark without one where it is to have none, and keep off it', () => {
    const own = dot('Hezcod Park', 500, 300);
    const bare = { ...dot('Duknem End', 540, 315), isNamed: false };
    const names = named([own, bare]);
    assert.deepEqual(textsOf(names), ['Hezcod Park']);
    const [first] = names[0]?.written ?? [];
    assert.ok(first !== undefined && first.x < 500);
  });

  it('make way for one that could go nowhere else', () => {
    // So low a sheet that a name goes beside its mark alone, the second's on the left.
    const dots = [dot('Hezcod', 100, 18), dot('Yorbip', 210, 18)];
    const names = mapNames({
      sheet: [0, 0, 240, 36],
      dots,
      lines: [],
      lineThick: 10,
      measure,
    });
    assert.deepEqual(new Set(textsOf(names)), new Set(['Hezcod', 'Yorbip']));
  });

  it('leave out another line’s where there is no clear room for one', () => {
    const own = dot('Hezcod Park', 500, 300);
    const apart = { ...dot('Duknem End', 800, 300), isOfLine: false };
    assert.deepEqual(textsOf(named([apart, own])), [
      'Duknem End',
      'Hezcod Park',
    ]);
    // Hemmed in by lines on every side.
    const about = [770, 830].map(
      (x): Ruled => ({
        isOfLine: false,
        between: [
          { x, y: 0 },
          { x, y: 600 },
        ],
      }),
    );
    assert.deepEqual(textsOf(named([apart, own], [LINE, ...about])), [
      'Hezcod Park',
    ]);
  });
});
