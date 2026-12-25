import type { Sign } from '@/arcade/entities/game';

import {
  type Box,
  type Canvas,
  canvasOf,
  edgesOf,
  lay,
  TURN,
} from '../../canvas';
import { INK, isGround } from '../../colour';
import { type Drawer, type Drawn, lap, slateOn } from '../model/slate';
import { BETWEEN } from './between';

const DRAWERS: Record<Sign, Drawer> = {
  ...BETWEEN,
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
  many: ({ disc, seconds }) => {
    const lit = Math.floor(seconds * 5) % 3;
    for (const [n, [x, y]] of (
      [
        [0.5, 0.24],
        [0.24, 0.7],
        [0.76, 0.7],
      ] as const
    ).entries()) {
      disc(x, y, 0.2, n === lit ? INK.accent : INK.text);
    }
  },
  shut: ({ bar, disc, seconds }) => {
    const near = lap(seconds, 1.2) < 0.5 ? 0.42 : 0.36;
    disc(0.5, 0.5, 0.14, INK.accent);
    for (const way of [-1, 1]) {
      bar(0.5 + way * near, 0.5, 0.1, near * 2 + 0.1, INK.text);
      bar(0.5, 0.5 + way * near, near * 2 + 0.1, 0.1, INK.text);
    }
  },
  order: ({ bar, seconds }) => {
    const lit = Math.floor(seconds * 3) % 3;
    for (let n = 0; n < 3; n += 1) {
      const tall = 0.3 + n * 0.28;
      const ink = n === lit ? INK.accent : INK.dim;
      bar(0.18 + n * 0.32, 0.94 - tall / 2, 0.24, tall, ink);
    }
  },
  edge: ({ bar, shape, seconds }) => {
    const on = lap(seconds, 0.9) * 0.2;
    for (let n = 0; n < 4; n += 1) {
      bar(0.88, 0.14 + n * 0.24, 0.16, 0.14, INK.text);
    }
    bar(0.2 + on, 0.5, 0.26, 0.14, INK.accent);
    shape([0.62 + on, 0.5, 0.32 + on, 0.24, 0.32 + on, 0.76], INK.accent);
  },
  falls: ({ bar, shape, seconds }) => {
    const on = lap(seconds, 0.8) * 0.2;
    for (const x of [0.16, 0.84]) bar(x, 0.24 + on, 0.07, 0.3, INK.dim);
    bar(0.5, 0.18 + on, 0.2, 0.3, INK.text);
    shape([0.5, 0.78 + on, 0.18, 0.36 + on, 0.82, 0.36 + on], INK.text);
  },
  warp: ({ disc, seconds }) => {
    const beat = Math.floor(seconds * 8);
    for (let ring = 0; ring < 4; ring += 1) {
      const isLit = (ring + beat) % 2 === 0;
      disc(0.5, 0.5, 0.48 - ring * 0.12, isLit ? INK.other : INK.text);
    }
  },
  death: ({ disc, bar, seconds }) => {
    const ink = lap(seconds, 0.7) < 0.5 ? INK.text : INK.other;
    disc(0.5, 0.4, 0.38, ink);
    bar(0.5, 0.78, 0.44, 0.26, ink);
    disc(0.34, 0.44, 0.12, INK.box);
    disc(0.66, 0.44, 0.12, INK.box);
    bar(0.5, 0.62, 0.08, 0.1, INK.box);
    for (const x of [0.4, 0.5, 0.6]) bar(x, 0.86, 0.04, 0.12, INK.box);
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
    disc(0.42, 0.44, 0.07, INK.text);
  },
  time: ({ disc, line, bar, side, seconds }) => {
    disc(0.5, 0.52, 0.46, INK.text);
    disc(0.5, 0.52, side < 12 ? 0.3 : 0.37, INK.box);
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
          isLit ? INK.text : INK.other,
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
  if (!drawn.isWire) {
    DRAWERS[sign](slateOn(canvas, box, seconds), drawn);
    return;
  }
  const { wide, tall } = box;
  const own = canvasOf(wide, tall);
  DRAWERS[sign](slateOn(own, { x: 0, y: 0, wide, tall }, seconds), drawn);
  lay(
    canvas,
    edgesOf(own, (ink) => (isGround(ink) ? 0 : ink)),
    box,
  );
}
