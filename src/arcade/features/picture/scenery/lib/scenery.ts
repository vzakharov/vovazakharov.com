import type { Rolls } from '@/arcade/shared/rolls';

import {
  type Canvas,
  canvasOf,
  clamp,
  noise,
  screenAt,
  type Span,
  speckle,
} from '../../canvas';
import { INK, SKY } from '../../colour';

/** What a dot of a scenery is, by how far across and down it is, each from 0 to 1: a level from 0, the far or dark end of the sky's inks, to 1. */
type Level = (x: number, y: number, column: number, row: number) => number;

/** How a scenery is made: its dice thrown once, then a level a dot. */
type Maker = (rolls: Rolls, span: Span) => Level;

const hill =
  (rolls: Rolls, name: string, foot: number, tall: number, rough: number) =>
  (x: number): number => {
    const seed = rolls.whole(name, 0, 9999);
    const bumps =
      noise(x * rough, 0, seed) * 0.65 +
      noise(x * rough * 2.7, 1, seed) * 0.25 +
      noise(x * rough * 7, 2, seed) * 0.1;
    return foot - bumps * tall;
  };

const SCENERIES = {
  /** A low sun in bars, and a net of lines going off to it. */
  sunset: (rolls) => {
    const horizon = 0.62;
    const [sunX, sunY] = [rolls.among('sun', [0.5, 0.3, 0.7]), 0.44];
    const reach = 0.16 + rolls.share('reach') * 0.1;
    const peaks = hill(rolls, 'peaks', horizon, 0.2, 5);
    return (x, y) => {
      if (y > horizon) {
        const deep = (y - horizon) / (1 - horizon);
        const away = 1 / (deep + 0.04);
        const across = ((x - 0.5) * away * 7 + 100) % 1;
        const along = (away * 2.4) % 1;
        const wire = 0.05 + 0.02 * away;
        return across < wire || along < 0.1 ? 0.45 + 0.5 * deep : 0.04;
      }
      if (y > peaks(x)) return 0.02;
      const [dx, dy] = [(x - sunX) * 1.33, y - sunY];
      if (dx * dx + dy * dy < reach * reach) {
        const down = (dy + reach) / (reach * 2);
        const isGap = down > 0.45 && (down * 11) % 1 < (down - 0.4) * 0.9;
        if (!isGap) return 1 - 0.35 * down;
      }
      return 0.08 + 0.5 * (y / horizon) ** 2;
    };
  },
  /** A planet, and a cloud of light behind it. */
  space: (rolls) => {
    const [px, py] = [
      rolls.among('px', [0.16, 0.84, 0.72]),
      rolls.among('py', [0.3, 0.78, 0.7]),
    ];
    const reach = 0.16 + rolls.share('reach') * 0.2;
    const isRinged = rolls.happens('ring', 0.5);
    const seed = rolls.whole('seed', 0, 9999);
    return (x, y) => {
      const [dx, dy] = [((x - px) * 1.33) / reach, (y - py) / reach];
      const far = dx * dx + dy * dy;
      const tilt = dy - dx * 0.24;
      const ring = dx * dx * 0.32 + tilt * tilt * 9;
      const isFront = tilt > 0 || far > 1;
      if (isRinged && ring > 0.7 && ring < 1.1 && isFront) return 0.7;
      if (far < 1) {
        const bands = noise(dx * 1.4, dy * 5 + dx, seed) * 0.3;
        return clamp(0.62 - (dx + dy) * 0.36 + bands - 0.1, 0.03, 1);
      }
      const cloud = noise(x * 5, y * 4, seed) * noise(x * 11, y * 9, seed + 1);
      return clamp(cloud * 0.9 - 0.16, 0, 0.5);
    };
  },
  /** Hills behind hills, and a moon. */
  hills: (rolls) => {
    const layers = [0.62, 0.76, 0.92].map((foot, n) =>
      hill(rolls, `hill/${String(n)}`, foot + 0.12, 0.3 - n * 0.05, 3 + n * 2),
    );
    const moon = rolls.among('moon', [0.2, 0.78]);
    return (x, y) => {
      for (const [n, layer] of layers.toReversed().entries()) {
        if (y > layer(x)) return 0.02 + n * 0.13;
      }
      const [dx, dy] = [(x - moon) * 1.33, y - 0.24];
      if (dx * dx + dy * dy < 0.006) return 0.95;
      return 0.22 + 0.55 * y;
    };
  },
  /** A town by night, its windows lit. */
  town: (rolls, { wide, tall }) => {
    const seed = rolls.whole('seed', 0, 9999);
    const block = Math.max(8, Math.floor(wide / rolls.whole('blocks', 11, 18)));
    return (_, y, column, row) => {
      for (const [n, scale] of [1, 1.45].entries()) {
        const house = Math.floor(column / (block * scale)) + n * 100;
        const roof = 0.42 + n * 0.12 + speckle(house, 1, seed) * 0.36;
        if (y < roof) continue;
        if (n === 1) return 0.2;
        const [wx, wy] = [column % 4, (row - Math.floor(roof * tall)) % 5];
        const isWindow = wx < 2 && wy > 1 && wy < 4 && y > roof + 0.02;
        const isOn =
          speckle(column >> 2, Math.floor((row - roof * tall) / 5), seed + 5) <
          0.36;
        return isWindow && isOn ? 0.92 : 0.03;
      }
      return 0.1 + 0.4 * y;
    };
  },
  /** Rays from behind the name. */
  rays: (rolls) => {
    const count = rolls.among('count', [10, 14, 18]);
    const turn = rolls.share('turn');
    const middle = rolls.among('middle', [0.32, 0.5, 1.1]);
    return (x, y) => {
      const [dx, dy] = [(x - 0.5) * 1.33, y - middle];
      const angle = Math.atan2(dy, dx) / (2 * Math.PI) + 1 + turn;
      const far = Math.sqrt(dx * dx + dy * dy);
      return (angle * count) % 1 < 0.5 ? 0.5 - far * 0.42 : 0.12;
    };
  },
  /** A chequered floor under a dark sky. */
  floor: (rolls) => {
    const horizon = rolls.among('horizon', [0.5, 0.58]);
    const slant = rolls.among('slant', [0, 0.5]);
    return (x, y) => {
      if (y < horizon) return 0.34 * (y / horizon) ** 3;
      const deep = (y - horizon) / (1 - horizon);
      const away = 1 / (deep + 0.05);
      const across = Math.floor((x - 0.5) * away * 4 + away * slant + 100);
      const along = Math.floor(away * 2.2);
      return (across + along) % 2 === 0 ? 0.12 + 0.55 * deep : 0.06;
    };
  },
  /** Ring in ring, going away. */
  well: (rolls) => {
    const sides = rolls.among('sides', [0, 4, 6, 8]);
    return (x, y) => {
      const [dx, dy] = [(x - 0.5) * 1.33, y - 0.5];
      const angle = Math.atan2(dy, dx);
      const part = sides === 0 ? 0 : ((angle * sides) / (2 * Math.PI) + 40) % 1;
      const flat =
        sides === 0 ? 1 : Math.cos(((part - 0.5) * 2 * Math.PI) / sides);
      const far = Math.max(0.03, Math.sqrt(dx * dx + dy * dy) * flat);
      return Math.floor(1.4 / far) % 2 === 0 ? far * 0.8 : 0.05;
    };
  },
  /** Bands of light that swell and thin. */
  bands: (rolls) => {
    const count = rolls.among('count', [5, 7, 9]);
    const lean = rolls.among('lean', [0, 0.4, -0.4]);
    return (x, y) =>
      0.06 + 0.5 * Math.sin((y + x * lean) * count * Math.PI) ** 6;
  },
  /** A cloud of dots. */
  mist: (rolls) => {
    const seed = rolls.whole('seed', 0, 9999);
    return (x, y) =>
      noise(x * 6, y * 5, seed) * 0.7 * noise(x * 13, y * 11, seed + 3) * 1.3;
  },
  /** Leaning squares, two tones of them. */
  quilt: (rolls) => {
    const many = rolls.among('many', [8, 12, 16]);
    const lean = rolls.among('lean', [0, 1]);
    return (x, y) => {
      const [across, along] = [x * many * 1.33, y * many];
      const [u, v] =
        lean === 0 ? [across, along] : [across + along, across - along + 40];
      return (Math.floor(u) + Math.floor(v)) % 2 === 0 ? 0.2 : 0.1;
    };
  },
} satisfies Record<string, Maker>;
export type Scenery = keyof typeof SCENERIES;

/**
 * `scenery` in the sky's inks, drawn once: nothing in it is lighter than
 * `most`, from 0 to 1, for what is played over it must stand out.
 */
export function sceneryOf(
  scenery: Scenery,
  rolls: Rolls,
  span: Span,
  most: number,
): Canvas {
  const { wide, tall } = span;
  const canvas = canvasOf(wide, tall);
  const level = SCENERIES[scenery](rolls, span);
  for (let row = 0; row < tall; row += 1) {
    for (let column = 0; column < wide; column += 1) {
      const x = (column + 0.5) / wide;
      const y = (row + 0.5) / tall;
      const height = clamp(level(x, y, column, row)) * most * (SKY - 1);
      const ink = Math.floor(height + screenAt(column, row));
      canvas.dots[row * wide + column] = INK.sky + Math.min(SKY - 1, ink);
    }
  }
  return canvas;
}
