import type { Glass } from '@/arcade/shared/glass';
import type { Rolls } from '@/arcade/shared/rolls';
import type { Tongue } from '@/arcade/shared/tongue';

import { type Canvas, canvasOf, fill, frame, lay, speckle } from '../../canvas';
import type { Rgb } from '../../colour';
import { type Font, fontOf } from '../../type';

/** The inks of a board that knows of no game yet: black, white, the six the guns make, and two greys. */
const TEST: readonly Rgb[] = [
  [0, 0, 0],
  [236, 236, 236],
  [236, 40, 40],
  [40, 220, 60],
  [60, 80, 250],
  [240, 220, 50],
  [60, 220, 230],
  [230, 60, 220],
  [110, 110, 120],
  [40, 40, 50],
];

/** What lies in it besides the letters of the machine's own tongue. */
const GARBAGE = [...'0#8%3/&7=1?9*'];

/** Memory never written to: whatever letters lie in it. */
function garbage(
  canvas: Canvas,
  font: Font,
  letters: readonly string[],
  seed: number,
  beat: number,
): void {
  for (let row = 0; row < 24; row += 1) {
    for (let column = 0; column < 40; column += 1) {
      const block = speckle(column >> 2, row >> 1, seed + (beat >> 3));
      const at = Math.floor(speckle(column, row, seed) * letters.length);
      if (block < 0.25) continue;
      const letter =
        letters[(at + Math.floor(block * 9)) % letters.length] ?? '0';
      const ink = 1 + Math.floor(block * 7.99);
      const [x, y] = [column * 8, row * 10];
      if (block > 0.8) fill(canvas, { x, y, wide: 8, tall: 10 }, ink);
      else font.write(canvas, letter, { x, y: y + 1 }, { ink });
    }
  }
}

/** A net to set the guns by. */
function crosshatch(canvas: Canvas, ink: number): void {
  for (let x = 0; x < 320; x += 20) {
    fill(canvas, { x: x + 10, y: 0, wide: 1, tall: 240 }, ink);
  }
  for (let y = 0; y < 240; y += 20) {
    fill(canvas, { x: 0, y: y + 10, wide: 320, tall: 1 }, ink);
  }
  frame(canvas, { x: 0, y: 0, wide: 320, tall: 240 }, 5);
}

/** The machine testing its own parts, one after another. */
function report(
  canvas: Canvas,
  font: Font,
  tongue: Tongue | null,
  rolls: Rolls,
  seconds: number,
  done: number,
): void {
  const say = (english: string): string => tongue?.say(english) ?? english;
  const parts = rolls.shuffled('parts', [
    'WORK RAM',
    'VIDEO RAM',
    'COLOR PROM',
    'SOUND ROM',
    'PROGRAM ROM',
    'CHAR ROM',
    'OBJECT RAM',
    'WATCHDOG',
  ]);
  const chips = Array.from({ length: 8 }, (_, n) =>
    rolls
      .whole(`sum/${String(n)}`, 4096, 65_535)
      .toString(16)
      .toUpperCase(),
  );
  const at = done * parts.length;
  font.write(
    canvas,
    say('SELF TEST'),
    { x: 160, y: 14 },
    { ink: 5, align: 'middle', scale: 2 },
  );
  for (const [n, part] of parts.entries()) {
    if (n > at) break;
    const y = 46 + n * 14;
    const isDone = n + 1 <= at;
    font.write(canvas, say(part), { x: 40, y }, { ink: 1 });
    font.write(canvas, chips[n] ?? '', { x: 160, y }, { ink: 8 });
    const isLit = isDone || Math.floor(seconds * 8) % 2 === 0;
    if (isLit) {
      font.write(
        canvas,
        isDone ? say('OK') : '...',
        { x: 264, y },
        { ink: isDone ? 3 : 5 },
      );
    }
  }
  for (let n = 0; n < 8; n += 1) {
    fill(canvas, { x: 40 + n * 30, y: 172, wide: 30, tall: 20 }, n);
  }
  const box = { x: 40, y: 206, wide: 240, tall: 10 };
  frame(canvas, box, 1);
  for (let x = 2; x < 238 * done; x += 6) {
    fill(canvas, { x: 40 + x, y: 208, wide: 4, tall: 6 }, 6);
  }
}

type PaintBootParts = {
  rolls: Rolls;
  tongue: Tongue | null;
  seconds: number;
  done: number;
};

/**
 * A machine starting up, `done` of the way from 0 to 1, before any game is
 * known: garbage first, the net for a moment, and then its parts by turns.
 */
export function paintBoot(parts: PaintBootParts, glass: Glass): void {
  const { seconds, done, tongue } = parts;
  const rolls = parts.rolls.under('boot');
  const canvas = canvasOf(320, 240);
  const font = fontOf({
    tongue,
    wide: 6,
    tall: 7,
    stem: rolls.among('stem', [1, 2]),
    bar: 1,
    leans: false,
    square: rolls.happens('square', 0.4),
    waist: 3,
  });
  const beat = Math.floor(seconds * 12);
  // However long the search takes, a flicker of garbage comes back now and then.
  const isGarbled = done < 0.12 || (beat + rolls.whole('beat', 0, 90)) % 91 < 3;
  if (isGarbled) {
    const letters = [
      ...GARBAGE,
      ...Object.keys(tongue?.letters ?? { A: '', Z: '', K: '' }),
    ];
    garbage(canvas, font, letters, rolls.whole('seed', 0, 9999), beat);
  } else if (done < 0.2) crosshatch(canvas, rolls.among('net', [1, 3, 6]));
  else report(canvas, font, tongue, rolls, seconds, (done - 0.2) / 0.8);
  const roll = done < 0.12 ? Math.floor(seconds * 90) % 240 : 0;
  const rolled = canvasOf(320, 240);
  lay(rolled, canvas, { x: 0, y: roll });
  lay(rolled, canvas, { x: 0, y: roll - 240 });
  const { wide, tall, pixels } = glass;
  for (let y = 0; y < tall; y += 1) {
    const row = Math.floor((y * 240) / tall) * 320;
    for (let x = 0; x < wide; x += 1) {
      const ink = rolled.dots[row + Math.floor((x * 320) / wide)] ?? 0;
      const [red, green, blue] = TEST[ink] ?? [0, 0, 0];
      const at = (y * wide + x) * 4;
      pixels[at] = red;
      pixels[at + 1] = green;
      pixels[at + 2] = blue;
      pixels[at + 3] = 255;
    }
  }
}
