import type { Glass } from '@/arcade/shared/glass';

import { type Canvas, clamp, screenAt } from '../../canvas';
import {
  blend,
  contrast,
  INK,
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

/** Fills the glass from `canvas`, each of its dots as many of the glass's as it covers, `colour` being asked once for each. */
function spread(
  canvas: Canvas,
  glass: Glass,
  colour: (ink: number, x: number, y: number) => number,
): void {
  const words = wordsOf(glass);
  const across = Math.floor(glass.wide / canvas.wide);
  const along = Math.floor(glass.tall / canvas.tall);
  for (let y = 0; y < canvas.tall; y += 1) {
    const row = y * canvas.wide;
    const start = y * along * glass.wide;
    let at = start;
    for (let x = 0; x < canvas.wide; x += 1) {
      const word = colour(canvas.dots[row + x] ?? 0, x, y);
      for (let n = 0; n < across; n += 1) words[at + n] = word;
      at += across;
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
  const table = Uint32Array.from(colours, (colour) => packed(colour));
  const back = table[INK.back] ?? 0;
  const lineAt = (y: number, tall: number, seconds: number): number => {
    if (copper === 'none') return back;
    if (copper === 'sky') {
      return table[INK.sky + Math.floor((y / tall) * SKY * DIMMEST)] ?? back;
    }
    for (const [n, pace] of [0.7, 0.9, 1.3].entries()) {
      const middle = tall * (0.5 + 0.42 * Math.sin(seconds * pace + n * 2));
      const far = Math.abs(y - middle) / (tall * 0.05);
      if (far < 1) {
        return table[INK.sky + Math.floor((1 - far) * SKY * DIMMEST)] ?? back;
      }
    }
    return back;
  };
  return (canvas, glass, seconds) => {
    let [line, behind] = [-1, back];
    spread(canvas, glass, (ink, _, y) => {
      if (ink !== INK.back) return table[ink] ?? 0;
      if (y !== line) {
        line = y;
        behind = lineAt(y, canvas.tall, seconds);
      }
      return behind;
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
  const table = mixes.map(([one, other]) => [
    packed(one ?? [0, 0, 0]),
    packed(other ?? [0, 0, 0]),
  ]);
  return (canvas, glass) => {
    spread(canvas, glass, (ink, x, y) => table[ink]?.[(x + y) & 1] ?? 0);
  };
}

/** Two colours to a square of eight dots: what is behind, and what matters most in it. */
export function clash({ colours, quiet }: Palette): Develop {
  const table = Uint32Array.from(colours, (colour) => packed(colour));
  const weights = colours.map((_, ink) => {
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
        counts.fill(0);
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
          words[at] = (weights[dots[at] ?? 0] ?? 0) > 0 ? lit : paper;
        }
      }
    }
  };
}

/** One colour of light on a tube, or two or three where strips of cellophane lie over it. */
export type Tint = {
  lit: Rgb;
  unlit: Rgb;
  /** What the strips are, and how far down, as a share, each ends. */
  strips: ReadonlyArray<readonly [number, Rgb]>;
};

/** Whether a dot of a thing is where one part of it meets another, which only the dark between them tells apart where both are of one colour. */
function isGap({ dots, wide }: Canvas, ink: number, at: number): boolean {
  if (ink < ROW.scared * 8 || (ink & 7) !== SLOT.second) return false;
  const main = (ink & ~7) + SLOT.main;
  return dots[at - 1] === main || dots[at - wide] === main;
}

/** Light and no light, what is between being a screen of dots. */
export function screened(palette: Palette, tint: Tint): Develop {
  const lights = lightsOf(palette);
  const dark = packed(tint.unlit);
  const main = packed(tint.lit);
  const half = packed(blend(tint.unlit, tint.lit, 0.62));
  // Where there is no other colour, the player is the light at its strongest.
  const hot = packed(blend(tint.lit, [255, 255, 255], 0.6));
  const isTinted = tint.strips.length > 0;
  return (canvas, glass) => {
    let [line, lit] = [-1, main];
    spread(canvas, glass, (ink, x, y) => {
      if (y !== line) {
        line = y;
        const strip = tint.strips.find(([end]) => y < end * canvas.tall);
        lit = strip === undefined ? main : packed(strip[1]);
      }
      // Letters that matter less are less bright: a screen of dots is no letter.
      if (ink === INK.dim && !isTinted) return half;
      if (isGap(canvas, ink, y * canvas.wide + x)) return dark;
      const isLit = (lights[ink] ?? 0) > screenAt(x, y);
      return isLit ? (ink >> 3 === ROW.kinds && !isTinted ? hot : lit) : dark;
    });
  };
}

/** Segments that darken what is printed behind them, each with its shadow on the print. */
export function segments(palette: Palette, paper: Rgb, dark: Rgb): Develop {
  const lights = lightsOf(palette);
  const { colours } = palette;
  const isLit = colours.map((_, ink) => {
    const slot = ink & 7;
    if (ink >= ROW.scared * 8) return slot !== SLOT.dark && slot !== SLOT.white;
    if (ink >= INK.logo) return ink === INK.rim || ink < INK.logo + 12;
    return ink < INK.sky && !isBehind(ink);
  });
  const prints = colours.map((colour, ink) => {
    if (ink === INK.panel) return blend(paper, dark, 0.055);
    if (ink >= INK.sky && ink < INK.logo) {
      return blend(paper, colour, 0.28 + 0.2 * (lights[ink] ?? 0));
    }
    return paper;
  });
  const segment = packed(dark);
  const under = Uint32Array.from(prints, (colour) => packed(colour));
  const shaded = Uint32Array.from(prints, (colour) =>
    packed(blend(colour, dark, 0.2)),
  );
  return (canvas, glass) => {
    const { wide, dots } = canvas;
    const litAt = (at: number): boolean => isLit[dots[at] ?? 0] === true;
    spread(canvas, glass, (ink, x, y) => {
      const at = y * wide + x;
      if (isLit[ink] === true && !isGap(canvas, ink, at)) return segment;
      const table = litAt(at - wide * 2 - 1) ? shaded : under;
      return table[ink] ?? 0;
    });
  };
}

/** How bright a lamp four dots across is at each of them. */
const LAMP = [
  0.28, 0.8, 0.8, 0.28, 0.8, 1.25, 1, 0.8, 0.8, 1, 0.9, 0.7, 0.28, 0.8, 0.7,
  0.2,
];

const RED: Rgb = [255, 44, 24];
const AMBER: Rgb = [255, 170, 30];
const GREEN: Rgb = [80, 255, 90];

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
        ? GREEN
        : red >= cool && green <= 90
          ? RED
          : AMBER;
    const base = isOff
      ? unlit
      : blend(
          unlit,
          quiet.includes(ink >> 3) ? AMBER : lit,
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
