import type { Glass } from '@/arcade/shared/glass';

import { type Canvas, clamp, screenAt } from '../../canvas';
import {
  blend,
  contrast,
  FACE,
  INK,
  INK_ROWS,
  isBehind,
  lightOf,
  type Palette,
  type Rgb,
  ROW,
  SKY,
  SLOT,
  WRITTEN,
} from '../../colour';
import { lightsOf } from './light';

/** Puts a canvas on the glass, at a moment of the clock. */
export type Develop = (canvas: Canvas, glass: Glass, seconds: number) => void;

/** A colour as the glass's bytes read as one number. */
export const packed = ([red, green, blue]: Rgb): number =>
  ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;

export const wordsOf = ({ pixels }: Glass): Uint32Array =>
  new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length / 4);

const INKS = INK_ROWS * 8;

/** Which colour each ink is at each dot of a four by four screen, ink after ink for one dot after another. */
const tableOf = (
  word: (ink: number, x: number, y: number) => number,
): Uint32Array =>
  Uint32Array.from({ length: INKS * 16 }, (_, at) => {
    const place = Math.floor(at / INKS);
    return word(at % INKS, place % 4, place >> 2);
  });

/** Fills the glass from `canvas`, each of its dots as many of the glass's as it covers. */
function spread(
  { wide, tall, dots }: Canvas,
  glass: Glass,
  tableAt: (y: number) => Uint32Array,
): void {
  const words = wordsOf(glass);
  const across = Math.floor(glass.wide / wide);
  const along = Math.floor(glass.tall / tall);
  for (let y = 0; y < tall; y += 1) {
    const table = tableAt(y);
    const row = y * wide;
    const start = row * along * across;
    const line = (y & 3) * 4 * INKS;
    for (let x = 0; x < wide; x += 1) {
      const word = table[line + (x & 3) * INKS + (dots[row + x] ?? 0)] ?? 0;
      const at = start + x * across;
      for (let n = 0; n < across; n += 1) words[at + n] = word;
    }
    for (let n = 1; n < along; n += 1) {
      words.copyWithin(start + n * glass.wide, start, start + glass.wide);
    }
  }
}

/** What colour is behind everything, line by line, where a chip changes it as the beam goes down. */
export type Copper = 'none' | 'sky' | 'bars';

/** How far up the sky's inks what is behind everything goes: words are read over it. */
const DIMMEST = 0.45;

/** Every ink its own colour. */
export function plain({ colours }: Palette, copper: Copper): Develop {
  const own = Uint32Array.from(colours, (colour) => packed(colour));
  const table = tableOf((ink) => own[ink] ?? 0);
  const back = own[INK.back] ?? 0;
  const lineAt = (y: number, tall: number, seconds: number): number => {
    if (copper === 'none') return back;
    if (copper === 'sky') {
      return own[INK.sky + Math.floor((y / tall) * SKY * DIMMEST)] ?? back;
    }
    for (const [n, pace] of [0.7, 0.9, 1.3].entries()) {
      const middle = tall * (0.5 + 0.42 * Math.sin(seconds * pace + n * 2));
      const far = Math.abs(y - middle) / (tall * 0.05);
      if (far < 1) {
        return own[INK.sky + Math.floor((1 - far) * SKY * DIMMEST)] ?? back;
      }
    }
    return back;
  };
  return (canvas, glass, seconds) => {
    spread(canvas, glass, (y) => {
      if (copper !== 'none') {
        const behind = lineAt(y, canvas.tall, seconds);
        for (let at = INK.back; at < table.length; at += INKS) {
          table[at] = behind;
        }
      }
      return table;
    });
  };
}

const BLACK: Rgb = [0, 0, 0];

const gapOf = (one: Rgb, other: Rgb): number => {
  const [red, green, blue] = [
    one[0] - other[0],
    one[1] - other[1],
    one[2] - other[2],
  ];
  return red * red * 0.9 + green * green * 1.4 + blue * blue * 0.7;
};

/** Four colours, the first of them behind everything; what is between two of them is a screen of both. */
export function four({ colours }: Palette, own: readonly Rgb[]): Develop {
  const pairs = own.flatMap((one, n) =>
    own.slice(n).map((other) => [one, other] as const),
  );
  // What words are in, and what they are on, is never a screen of two.
  const [ground = BLACK] = own;
  const inks = own
    .slice(1)
    .toSorted((a, b) => contrast(b, ground) - contrast(a, ground))
    .filter((one, n) => n === 0 || contrast(one, ground) >= 3);
  const mixes = colours.map((colour, ink) => {
    if (ink < INK.sky || ink === INK.box) {
      const nth = Math.max(0, WRITTEN.indexOf(ink));
      const one = isBehind(ink) ? ground : (inks[nth % inks.length] ?? colour);
      return [one, one] as const;
    }
    let best = pairs[0];
    let least = Number.POSITIVE_INFINITY;
    for (const pair of pairs) {
      const rough = pair[0] === pair[1] ? 0 : 900 + gapOf(...pair) * 0.05;
      const cost = gapOf(colour, blend(pair[0], pair[1], 0.5)) + rough;
      if (cost < least) [best, least] = [pair, cost];
    }
    return best ?? [colour, colour];
  });
  const table = tableOf((ink, x, y) =>
    packed(mixes[ink]?.[(x + y) % 2] ?? BLACK),
  );
  return (canvas, glass) => {
    spread(canvas, glass, () => table);
  };
}

/** Two colours to a square of eight dots: what is behind, and what matters most in it. */
export function clash({ colours, quiet }: Palette): Develop {
  const table = Uint32Array.from(colours, (colour) => packed(colour));
  const weights = Float32Array.from(colours, (_, ink) => {
    const slot = ink & 7;
    const isThing = ink >= ROW.scared * 8;
    if (isBehind(ink) || (isThing && slot === SLOT.dark)) return 0;
    if (isThing && slot === SLOT.white) return 0.6;
    return quiet.includes(ink >> 3) ? 1 : 3;
  });
  const back = table[INK.back] ?? 0;
  const counts = new Float32Array(colours.length);
  return (canvas, glass) => {
    const words = wordsOf(glass);
    const { wide, tall, dots } = canvas;
    for (let top = 0; top < tall; top += 8) {
      for (let left = 0; left < wide; left += 8) {
        let [best, most, behind, behinds] = [0, 0, 0, 0];
        for (let n = 0; n < 64; n += 1) {
          const ink = dots[(top + (n >> 3)) * wide + left + (n & 7)] ?? 0;
          const weight = weights[ink] ?? 0;
          const count = (counts[ink] ?? 0) + Math.max(weight, 1);
          counts[ink] = count;
          if (weight > 0 && count > most) [best, most] = [ink, count];
          if (
            weight === 0 &&
            ink !== INK.black &&
            count > behinds &&
            ((ink & 7) !== SLOT.dark || ink < ROW.scared * 8)
          ) {
            [behind, behinds] = [ink, count];
          }
        }
        const paper = behinds === 0 ? back : (table[behind] ?? back);
        const lit = table[best] ?? 0;
        for (let n = 0; n < 64; n += 1) {
          const at = (top + (n >> 3)) * wide + left + (n & 7);
          const ink = dots[at] ?? 0;
          counts[ink] = 0;
          words[at] = (weights[ink] ?? 0) > 0 ? lit : paper;
        }
      }
    }
  };
}

/** The one colour of light a tube has, and what it is where there is none. */
export type Phosphor = { lit: Rgb; unlit: Rgb };

/** A phosphor, of two or three colours where strips of cellophane lie over it. */
export type Tint = Phosphor & {
  /** What the strips are, and how far down, as a share, each ends. */
  strips: ReadonlyArray<readonly [number, Rgb]>;
};

/** Puts the dark between a thing's one part and another, which nothing else tells apart where both are of one colour. */
function part({ dots, wide }: Canvas): void {
  for (let at = 0; at < dots.length; at += 1) {
    const ink = dots[at] ?? 0;
    if (ink < ROW.scared * 8 || (ink & 7) !== SLOT.second) continue;
    const main = ink - SLOT.second + SLOT.main;
    if (dots[at - 1] === main || dots[at - wide] === main) {
      dots[at] = ink - SLOT.second + SLOT.dark;
    }
  }
}

/** Light and no light, what is between being a screen of dots. */
export function screened(palette: Palette, tint: Tint): Develop {
  const lights = lightsOf(palette);
  const dark = packed(tint.unlit);
  const half = packed(blend(tint.unlit, tint.lit, 0.62));
  // Where there is no other colour, the player is the light at its strongest.
  const hot = packed(blend(tint.lit, [255, 255, 255], 0.6));
  const tableIn = (lit: number, isTinted: boolean): Uint32Array =>
    tableOf((ink, x, y) => {
      // Letters that matter less are less bright: a screen of dots is no letter.
      if (ink === INK.dim && !isTinted) return half;
      if ((lights[ink] ?? 0) <= screenAt(x, y)) return dark;
      return ink >> 3 === ROW.kinds && !isTinted ? hot : lit;
    });
  const isTinted = tint.strips.length > 0;
  const plainly = tableIn(packed(tint.lit), isTinted);
  const strips = tint.strips.map(([end, colour]) => ({
    end,
    table: tableIn(packed(colour), true),
  }));
  return (canvas, glass) => {
    part(canvas);
    spread(
      canvas,
      glass,
      (y) => strips.find(({ end }) => y < end * canvas.tall)?.table ?? plainly,
    );
  };
}

/** Segments that darken what is printed behind them, each with its shadow on the print. */
export function segments(palette: Palette, paper: Rgb, dark: Rgb): Develop {
  const lights = lightsOf(palette);
  const { colours } = palette;
  const isLit = Uint8Array.from(colours, (_, ink) => {
    const slot = ink & 7;
    if (ink >= ROW.scared * 8) {
      return Number(slot !== SLOT.dark && slot !== SLOT.white);
    }
    if (ink >= INK.logo) {
      return Number(ink === INK.rim || ink < INK.logo + FACE);
    }
    return Number(ink < INK.sky && !isBehind(ink));
  });
  const prints = colours.map((colour, ink) => {
    if (ink === INK.panel) return blend(paper, dark, 0.055);
    if (ink >= INK.sky && ink < INK.logo) {
      return blend(paper, colour, 0.28 + 0.2 * (lights[ink] ?? 0));
    }
    return paper;
  });
  const segment = packed(dark);
  const under = Uint32Array.from(prints, (colour, ink) =>
    isLit[ink] === 1 ? segment : packed(colour),
  );
  const shaded = Uint32Array.from(prints, (colour, ink) =>
    isLit[ink] === 1 ? segment : packed(blend(colour, dark, 0.2)),
  );
  return (canvas, glass) => {
    part(canvas);
    const { wide, dots } = canvas;
    const words = wordsOf(glass);
    for (let at = 0; at < dots.length; at += 1) {
      // Up and to the left is where the light comes from.
      const isShaded = isLit[dots[at - wide * 2 - 1] ?? 0] === 1;
      words[at] = (isShaded ? shaded : under)[dots[at] ?? 0] ?? 0;
    }
  };
}

/** How bright a lamp four dots across is at each of them. */
const LAMP = [
  0.28, 0.8, 0.8, 0.28, 0.8, 1.25, 1, 0.8, 0.8, 1, 0.9, 0.7, 0.28, 0.8, 0.7,
  0.2,
];

/** What a lamp may be. */
const LIT = {
  red: [255, 44, 24],
  amber: [255, 170, 30],
  green: [80, 255, 90],
} as const satisfies Record<string, Rgb>;

/** Round lamps with the dark between them, red, amber and green. */
export function lamps({ colours, quiet }: Palette): Develop {
  const unlit: Rgb = [30, 15, 15];
  const table = colours.map((colour, ink) => {
    const isOff = isBehind(ink) || lightOf(colour) < 0.08;
    const isYou = ink >> 3 === ROW.kinds;
    const [red, green, blue] = colour;
    const cool = Math.max(green, blue);
    const lit: Rgb =
      isYou || (green > 90 && red <= 90)
        ? LIT.green
        : red >= cool && green <= 90
          ? LIT.red
          : LIT.amber;
    const base = isOff
      ? unlit
      : blend(
          unlit,
          quiet.includes(ink >> 3) ? LIT.amber : lit,
          // What the place is made of glows no more than it has to.
          quiet.includes(ink >> 3) ? 0.42 : clamp(0.55 + lightOf(colour)),
        );
    return LAMP.map((share) =>
      packed([
        Math.min(255, Math.round(base[0] * share)),
        Math.min(255, Math.round(base[1] * share)),
        Math.min(255, Math.round(base[2] * share)),
      ]),
    );
  });
  return ({ wide, dots }, glass) => {
    const words = wordsOf(glass);
    for (let y = 0; y < glass.tall; y += 1) {
      const row = (y >> 2) * wide;
      for (let x = 0; x < glass.wide; x += 1) {
        const lamp = table[dots[row + (x >> 2)] ?? 0];
        words[y * glass.wide + x] = lamp?.[(y & 3) * 4 + (x & 3)] ?? 0;
      }
    }
  };
}
