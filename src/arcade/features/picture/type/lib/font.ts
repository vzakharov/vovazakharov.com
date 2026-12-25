import {
  type Canvas,
  canvasOf,
  fill,
  lay,
  layStretched,
  type Spot,
} from '../../canvas';
import { standing } from '../model/tongue';
import { type Script, strokesOf } from './strokes';

/** A machine's small letters: a cell of dots each, one like another in size. */
export type Face = Script & {
  /** The letter itself, in dots; the gap after it is one more. */
  wide: number;
  tall: number;
  /** How many dots a stroke down is wide, and a stroke across deep. */
  stem: number;
  bar: number;
  /** Whether its upper half stands a dot to the right. */
  leans: boolean;
};

/** Where text goes from the place it is given. */
export type Aligned = 'left' | 'middle' | 'right';

type Set = { ink: number; align?: Aligned; scale?: number; shadow?: number };

/** A ROM of letters, each drawn once. */
export type Font = {
  /** How tall a letter is, and how far apart letters and lines are. */
  tall: number;
  pitch: number;
  leading: number;
  glyph: (letter: string) => Canvas;
  /** Writes `text` with its top at `at`, whichever way its letters run. */
  write: (canvas: Canvas, text: string, at: Spot, set: Set) => void;
  widthOf: (text: string, scale?: number) => number;
  /** `text` in lines of at most `wide` dots, broken between words. */
  wrapped: (text: string, wide: number) => string[];
};

export function fontOf(face: Face): Font {
  const { wide, tall, stem, bar, leans } = face;
  const cell = wide + Number(leans);
  const pitch = cell + 1;
  const glyphs = new Map<string, Canvas>();

  const drawn = (letter: string): Canvas => {
    const glyph = canvasOf(cell, tall + 1);
    const across = (x: number): number => Math.round((x * (wide - stem)) / 4);
    const down = (y: number): number => Math.round((y * (tall - bar)) / 6);
    const pen = (x: number, y: number): void => {
      const lean = leans && y < tall / 2 ? 1 : 0;
      fill(glyph, { x: x + lean, y, wide: stem, tall: bar }, 1);
    };
    for (const stroke of strokesOf(letter, face)) {
      for (const [n, to] of stroke.entries()) {
        const from = stroke[n - 1] ?? to;
        const [fx, fy] = [across(from[0]), down(from[1])];
        const [dx, dy] = [across(to[0]) - fx, down(to[1]) - fy];
        const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
        for (let step = 0; step <= steps; step += 1) {
          pen(
            fx + Math.round((dx * step) / steps),
            fy + Math.round((dy * step) / steps),
          );
        }
      }
    }
    return glyph;
  };
  const glyph = (letter: string): Canvas => {
    const known = glyphs.get(letter);
    if (known !== undefined) return known;
    const made = drawn(letter);
    glyphs.set(letter, made);
    return made;
  };
  /** The letter in `ink` rather than in the ink its drawing has. */
  const inked = (letter: string, ink: number): Canvas => {
    const { dots, ...span } = glyph(letter);
    return { ...span, dots: dots.map((dot) => dot * ink) };
  };
  const inkedGlyphs = new Map<string, Canvas>();
  const glyphIn = (letter: string, ink: number): Canvas => {
    const key = `${letter}${String(ink)}`;
    const known = inkedGlyphs.get(key) ?? inked(letter, ink);
    inkedGlyphs.set(key, known);
    return known;
  };

  const widthOf = (text: string, scale = 1): number =>
    Math.max(0, text.length * pitch - 1) * scale;

  return {
    tall,
    pitch,
    leading: tall + Math.max(3, Math.round(tall / 2.4)),
    glyph,
    widthOf,
    write: (canvas, text, at, { ink, align = 'left', scale = 1, shadow }) => {
      const long = widthOf(text, scale);
      const share = { left: 0, middle: 0.5, right: 1 }[align];
      const left = Math.round(at.x - long * share);
      const put = (x: number, y: number, letter: string, of: number): void => {
        const picture = glyphIn(letter, of);
        if (scale === 1) lay(canvas, picture, { x, y });
        else {
          layStretched(canvas, picture, {
            x,
            y,
            wide: picture.wide * scale,
            tall: picture.tall * scale,
          });
        }
      };
      for (const [n, letter] of Array.from(
        standing(text, face.tongue),
      ).entries()) {
        if (letter === ' ') continue;
        const x = left + n * pitch * scale;
        if (shadow !== undefined) put(x + scale, at.y + scale, letter, shadow);
        put(x, at.y, letter, ink);
      }
    },
    wrapped: (text, long) => {
      const lines: string[] = [];
      for (const word of text.split(' ')) {
        const last = lines.at(-1);
        const joined = last === undefined ? word : `${last} ${word}`;
        if (last !== undefined && widthOf(joined) <= long) {
          lines[lines.length - 1] = joined;
        } else lines.push(word);
      }
      return lines;
    },
  };
}
