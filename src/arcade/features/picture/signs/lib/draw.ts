import type { Box, Canvas } from '../../canvas';
import { INK } from '../../colour';
import type { Sign } from '../model/sign';
import { type Slate, slateOn } from '../model/slate';

/** How the signs of one machine are drawn. */
export type Drawn = {
  /** Which ways a stick can be pushed there, each a step across and down. */
  ways: ReadonlyArray<readonly [number, number]>;
  /** Whether what is read first is on the right. */
  isBack: boolean;
};

/** Goes from 0 to 1 and again, `every` seconds. */
const lap = (seconds: number, every: number): number => (seconds / every) % 1;

const TURN = 2 * Math.PI;

type Drawer = (slate: Slate, drawn: Drawn) => void;

const DRAWERS: Record<Sign, Drawer> = {
  stick: ({ disc, bar, shape, line, seconds }, { ways }) => {
    const beat = Math.floor(seconds * 2.4);
    const isPushed = beat % 2 === 0;
    const [dx, dy] = (isPushed ? ways[(beat >> 1) % ways.length] : null) ?? [
      0, 0,
    ];
    const [x, y] = [0.5 + dx * 0.2, 0.36 + dy * 0.1];
    bar(0.5, 0.9, 0.7, 0.16, INK.dim);
    bar(0.5, 0.78, 0.3, 0.1, INK.text);
    for (const aside of [-0.03, 0.02, 0.06]) {
      line([0.5 + aside, 0.78], [x + aside, y], INK.text);
    }
    disc(x, y, 0.17, INK.other);
    for (const [ax, ay] of ways) {
      const isLit = isPushed && ax === dx && ay === dy;
      const [tipX, tipY] = [0.5 + ax * 0.5, 0.36 + ay * 0.36];
      const [footX, footY] = [tipX - ax * 0.12, tipY - ay * 0.12];
      shape(
        [
          tipX,
          tipY,
          footX + ay * 0.13,
          footY + ax * 0.13,
          footX - ay * 0.13,
          footY - ax * 0.13,
        ],
        isLit ? INK.accent : INK.dim,
      );
    }
  },
  button: ({ disc, bar, shape, line, seconds }) => {
    const isDown = lap(seconds, 0.8) < 0.45;
    const y = isDown ? 0.76 : 0.62;
    bar(0.5, 0.9, 0.84, 0.18, INK.dim);
    bar(0.5, (y + 0.82) / 2, 0.52, 0.84 - y, INK.side);
    disc(0.5, y, 0.27, INK.other);
    bar(0.5, y + 0.1, 0.52, 0.14, INK.other);
    // The finger that presses it.
    const tip = isDown ? 0.46 : 0.28;
    bar(0.5, tip - 0.2, 0.14, 0.26, INK.text);
    shape([0.5, tip, 0.28, tip - 0.2, 0.72, tip - 0.2], INK.text);
    if (!isDown) return;
    line([0.1, 0.56], [0.2, 0.64], INK.accent);
    line([0.9, 0.56], [0.8, 0.64], INK.accent);
    line([0.02, 0.74], [0.14, 0.76], INK.accent);
    line([0.98, 0.74], [0.86, 0.76], INK.accent);
  },
  meets: ({ shape, bar, disc, seconds }) => {
    const share = lap(seconds, 1);
    const isMet = share > 0.6;
    const gap = isMet ? 0.03 : 0.2 - share * 0.28;
    for (const side of [-1, 1]) {
      const tip = 0.5 + side * gap;
      shape(
        [tip, 0.5, tip + side * 0.2, 0.28, tip + side * 0.2, 0.72],
        INK.text,
      );
      bar(tip + side * 0.26, 0.5, 0.16, 0.14, INK.text);
    }
    if (!isMet) return;
    for (let n = 0; n < 6; n += 1) {
      const [dx, dy] = [Math.sin((n * TURN) / 6), Math.cos((n * TURN) / 6)];
      disc(0.5 + dx * 0.16, 0.5 + dy * 0.38, 0.05, INK.accent);
    }
  },
  gives: ({ shape, bar, seconds }, { isBack }) => {
    const way = isBack ? -1 : 1;
    const on = 0.5 + way * (lap(seconds, 0.9) < 0.5 ? 0.06 : 0);
    bar(on - way * 0.16, 0.5, 0.46, 0.2, INK.accent);
    shape(
      [on + way * 0.4, 0.5, on + way * 0.04, 0.16, on + way * 0.04, 0.84],
      INK.accent,
    );
  },
  gone: ({ disc, seconds }) => {
    const share = lap(seconds, 1.1);
    const far = 0.14 + 0.3 * Math.sqrt(share);
    for (let n = 0; n < 8; n += 1) {
      const [dx, dy] = [Math.sin((n * TURN) / 8), Math.cos((n * TURN) / 8)];
      const reach = 0.1 * (1 - share) + 0.03;
      disc(
        0.5 + dx * far,
        0.5 + dy * far,
        reach,
        n % 2 === 0 ? INK.text : INK.dim,
      );
    }
  },
  all: ({ disc, seconds }) => {
    const lit = Math.floor(seconds * 9) % 9;
    for (let n = 0; n < 9; n += 1) {
      const [x, y] = [0.2 + (n % 3) * 0.3, 0.2 + Math.floor(n / 3) * 0.3];
      disc(x, y, 0.1, n === lit ? INK.accent : INK.text);
    }
  },
  death: ({ disc, bar, seconds }) => {
    const ink = lap(seconds, 0.7) < 0.5 ? INK.text : INK.other;
    disc(0.5, 0.4, 0.38, ink);
    bar(0.5, 0.78, 0.44, 0.26, ink);
    disc(0.34, 0.44, 0.12, INK.black);
    disc(0.66, 0.44, 0.12, INK.black);
    bar(0.5, 0.62, 0.08, 0.1, INK.black);
    for (const x of [0.4, 0.5, 0.6]) bar(x, 0.86, 0.04, 0.12, INK.black);
  },
  points: ({ shape, disc, seconds }) => {
    const share = lap(seconds, 1.2);
    const tall = 0.45 + 0.03 * Math.sin(share * TURN);
    const corners = Array.from({ length: 10 }, (_, n) => {
      const reach = n % 2 === 0 ? tall : tall * 0.45;
      const angle = (n * TURN) / 10;
      return [0.5 + Math.sin(angle) * reach, 0.52 - Math.cos(angle) * reach];
    });
    shape(corners.flat(), INK.accent);
    disc(0.42, 0.44, 0.07, INK.white);
  },
  time: ({ disc, line, bar, side, seconds }) => {
    disc(0.5, 0.52, 0.46, INK.text);
    disc(0.5, 0.52, side < 12 ? 0.3 : 0.37, INK.black);
    const angle = lap(seconds, 2) * TURN;
    line(
      [0.5, 0.52],
      [0.5 + Math.sin(angle) * 0.28, 0.52 - Math.cos(angle) * 0.28],
      INK.accent,
    );
    if (side >= 12) {
      line([0.5, 0.52], [0.5, 0.3], INK.text);
      bar(0.5, 0.03, 0.2, 0.08, INK.text);
    }
  },
  round: ({ bar, side, seconds }) => {
    bar(0.12, 0.52, 0.08, 0.92, INK.text);
    const many = side < 12 ? 3 : 4;
    const [wide, tall] = [0.8 / many, 0.56 / (many - 1)];
    for (let column = 0; column < many; column += 1) {
      const sway = side < 12 ? 0 : 0.05 * Math.sin(seconds * 6 - column * 1.3);
      for (let row = 0; row < many - 1; row += 1) {
        const isLit = (row + column) % 2 === 0;
        bar(
          0.18 + (column + 0.5) * wide,
          0.12 + (row + 0.5) * tall + sway,
          wide,
          tall,
          isLit ? INK.white : INK.other,
        );
      }
    }
  },
};

/** Draws `sign` to fill `box`, moving with the clock. */
export function drawSign(
  canvas: Canvas,
  sign: Sign,
  box: Box,
  seconds: number,
  drawn: Drawn,
): void {
  DRAWERS[sign](slateOn(canvas, box, seconds), drawn);
}
