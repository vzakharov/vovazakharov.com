import type { Sign } from '@/arcade/entities/game';

import { INK } from '../../colour';
import { type Drawer, lap, type Slate, TURN } from '../model/slate';

/** An arrow head at `x`, `y` that points `way` across, `reach` from its foot to its tip. */
const head = (
  { shape }: Slate,
  x: number,
  y: number,
  way: number,
  reach: number,
  ink: number,
): void => {
  shape([x + way * reach, y, x, y - reach * 0.9, x, y + reach * 0.9], ink);
};

/** The same, pointing down or up. */
const drop = (
  { shape }: Slate,
  x: number,
  y: number,
  way: number,
  reach: number,
  ink: number,
): void => {
  shape([x, y + way * reach, x - reach * 0.9, y, x + reach * 0.9, y], ink);
};

/** Bits flying from where two things met. */
const crash = ({ disc }: Slate, x: number, y: number): void => {
  for (let n = 0; n < 6; n += 1) {
    const [dx, dy] = [Math.sin((n * TURN) / 6), Math.cos((n * TURN) / 6)];
    disc(x + dx * 0.2, y + dy * 0.34, 0.06, INK.accent);
  }
};

const push =
  (way: number): Drawer =>
  (slate) => {
    const on = lap(slate.seconds, 0.9) * 0.24;
    const at = 0.5 + way * (on - 0.22);
    slate.bar(at - way * 0.12, 0.5, 0.3, 0.16, INK.text);
    head(slate, at, 0.5, way, 0.34, INK.text);
  };

/** What is said of two things, or of what comes of them. */
export const BETWEEN = {
  meets: (slate) => {
    const share = lap(slate.seconds, 1);
    const isMet = share > 0.6;
    const gap = isMet ? 0.03 : 0.22 - share * 0.3;
    for (const side of [-1, 1]) {
      const tip = 0.5 + side * gap;
      head(slate, tip + side * 0.28, 0.5, -side, 0.28, INK.text);
      slate.bar(tip + side * 0.34, 0.5, 0.16, 0.2, INK.text);
    }
    if (isMet) crash(slate, 0.5, 0.5);
  },
  above: (slate) => {
    const share = lap(slate.seconds, 0.9);
    const y = 0.1 + Math.min(share, 0.6) * 0.5;
    slate.bar(0.5, 0.9, 0.8, 0.16, INK.dim);
    slate.bar(0.5, y, 0.22, 0.26, INK.text);
    drop(slate, 0.5, y + 0.1, 1, 0.34, INK.text);
    if (share > 0.6) crash(slate, 0.5, 0.78);
  },
  behind: (slate, { isBack }) => {
    const way = isBack ? -1 : 1;
    const share = lap(slate.seconds, 1);
    // Whoever is come at looks the other way.
    slate.disc(0.5 + way * 0.24, 0.5, 0.24, INK.dim);
    slate.disc(0.5 + way * 0.38, 0.42, 0.07, INK.box);
    const at = 0.5 - way * (0.44 - Math.min(share, 0.6) * 0.3);
    head(slate, at, 0.5, way, 0.26, INK.text);
  },
  dash: (slate, { isBack }) => {
    const way = isBack ? -1 : 1;
    const beat = Math.floor(slate.seconds * 8) % 3;
    for (const [n, y] of [0.24, 0.5, 0.76].entries()) {
      const long = 0.28 + ((n + beat) % 3) * 0.1;
      slate.bar(0.5 - way * (0.46 - long / 2), y, long, 0.08, INK.dim);
    }
    head(slate, 0.5 + way * 0.02, 0.5, way, 0.44, INK.text);
  },
  colour: ({ disc, seconds }) => {
    const isTurned = lap(seconds, 1.2) < 0.5;
    disc(0.3, 0.5, 0.28, isTurned ? INK.accent : INK.other);
    disc(0.72, 0.5, 0.28, isTurned ? INK.accent : INK.other);
    disc(0.3, 0.5, 0.12, INK.text);
    disc(0.72, 0.5, 0.12, INK.text);
  },
  gives: (slate, { isBack }) => {
    const way = isBack ? -1 : 1;
    const on = 0.5 + way * (lap(slate.seconds, 0.9) < 0.5 ? 0.06 : 0);
    slate.bar(on - way * 0.16, 0.5, 0.46, 0.2, INK.accent);
    head(slate, on + way * 0.04, 0.5, way, 0.38, INK.accent);
  },
  after: (slate, { isBack }) => {
    const way = isBack ? -1 : 1;
    const on = lap(slate.seconds, 0.6) * 0.16;
    for (const from of [-0.36, -0.06, 0.24]) {
      const at = 0.42 + way * (from + on);
      head(slate, at, 0.5, way, 0.2, INK.text);
    }
  },
  away: (slate, { isBack }) => {
    const way = isBack ? -1 : 1;
    const on = lap(slate.seconds, 0.6) * 0.16;
    slate.bar(0.5 + way * 0.44, 0.5, 0.08, 0.8, INK.dim);
    for (const from of [0.2, -0.1]) {
      head(slate, 0.5 + way * (from - on), 0.5, -way, 0.26, INK.text);
    }
  },
  left: push(-1),
  right: push(1),
  together: ({ disc, seconds }) => {
    const near = 0.16 + 0.1 * Math.abs(Math.sin(seconds * 3));
    for (let n = 0; n < 4; n += 1) {
      const [dx, dy] = [n % 2 === 0 ? -1 : 1, n < 2 ? -1 : 1];
      disc(0.5 + dx * near, 0.5 + dy * near, 0.17, INK.text);
    }
  },
  still: ({ bar, seconds }) => {
    const ink = lap(seconds, 0.8) < 0.5 ? INK.other : INK.text;
    bar(0.32, 0.5, 0.22, 0.76, ink);
    bar(0.68, 0.5, 0.22, 0.76, ink);
  },
} satisfies Partial<Record<Sign, Drawer>>;
