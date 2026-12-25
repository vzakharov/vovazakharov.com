import { type Rolls, rollsOf } from '@/arcade/shared/rolls';

/** The tile the carpet repeats, in its units: as wide as two machines stand apart from middle to middle. */
const TILE = { wide: 400, tall: 200 } as const;

/** One figure is woven into each square this wide. */
const CELL = 40;

const GROUND = '#160c36';
const YARNS = [
  '#ff2fb3',
  '#27e5ff',
  '#ffe83d',
  '#ff7a1f',
  '#63ff7a',
  '#9a6bff',
];

/** A figure about the origin, no farther out than half a cell, in one yarn. */
const FIGURES: ReadonlyArray<(yarn: string) => string> = [
  (yarn) =>
    `<path d="M-15 4q5-13 10 0t10 0t10 0" fill="none" stroke="${yarn}" stroke-width="3.4" stroke-linecap="round"/>`,
  (yarn) =>
    `<path d="M-14 7l7-14l7 14l7-14l7 14" fill="none" stroke="${yarn}" stroke-width="3" stroke-linejoin="round"/>`,
  (yarn) =>
    `<path d="M0-12L12 9H-12Z" fill="none" stroke="${yarn}" stroke-width="2.8" stroke-linejoin="round"/>`,
  (yarn) => `<circle r="9" fill="none" stroke="${yarn}" stroke-width="3"/>`,
  (yarn) =>
    `<circle r="7" fill="${yarn}"/><ellipse rx="14" ry="4" fill="none" stroke="${yarn}" stroke-width="2"/>`,
  (yarn) =>
    `<path d="M0-14L3.4-3.4L14 0L3.4 3.4L0 14L-3.4 3.4L-14 0L-3.4-3.4Z" fill="${yarn}"/>`,
  (yarn) =>
    `<path d="M-11-8h22M-11 0h22M-11 8h22" stroke="${yarn}" stroke-width="3" stroke-linecap="round"/>`,
];

function woven(rolls: Rolls, across: number, down: number): string {
  const x = (across + 0.5) * CELL + rolls.whole('x', -5, 5);
  const y = (down + 0.5) * CELL + rolls.whole('y', -5, 5);
  const turn = rolls.whole('turn', 0, 359);
  const figure = rolls.among('figure', FIGURES)(rolls.among('yarn', YARNS));
  return `<g transform="translate(${String(x)} ${String(y)}) rotate(${String(turn)})">${figure}</g>`;
}

/** The carpet of the hall, as the address of the picture its tile is. */
export function carpetTile(): string {
  const rolls = rollsOf('0').under('carpet');
  const { wide, tall } = TILE;
  const figures = Array.from({ length: (wide * tall) / CELL ** 2 }, (_, nth) =>
    woven(
      rolls.under(String(nth)),
      nth % (wide / CELL),
      Math.floor(nth / (wide / CELL)),
    ),
  );
  const flecks = Array.from({ length: 70 }, (_, nth) => {
    const own = rolls.under(`fleck/${String(nth)}`);
    const [x, y] = [own.whole('x', 2, wide - 2), own.whole('y', 2, tall - 2)];
    return `<circle cx="${String(x)}" cy="${String(y)}" r="1.4" fill="${own.among('yarn', YARNS)}"/>`;
  });
  const drawn = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(wide)}" height="${String(tall)}" viewBox="0 0 ${String(wide)} ${String(tall)}"><rect width="100%" height="100%" fill="${GROUND}"/>${flecks.join('')}${figures.join('')}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(drawn)}")`;
}
