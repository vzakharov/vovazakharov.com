import type { WithInk, WithTall } from '@/kernel/shared/typings';

import {
  type Canvas,
  canvasOf,
  fill,
  lay,
  layStretched,
  type Span,
  type Spot,
} from '../../canvas';
import { LATIN_EVEN, LATIN_LOW } from '../config/letters';
import { type Script, strokesOf } from './strokes';

/** A machine's small letters: as many dots each, and one more between two. */
export type Face = Script &
  Span & {
    /** Whether its upper half stands a dot to the right. */
    leans: boolean;
  };

/** Where text goes from the place it is given. */
type Aligned = 'left' | 'middle' | 'right';

type Written = WithInk & {
  align?: Aligned;
  /** How many times as large as it is, one dot being so many. */
  times?: number;
  shadow?: number;
};

/** A ROM of letters, each drawn once. */
export type Font = WithTall & {
  /** How far apart letters and lines are. */
  perLetter: number;
  leading: number;
  glyph: (letter: string) => Canvas;
  /** Writes `text` with its top at `at`. */
  write: (canvas: Canvas, text: string, at: Spot, set: Written) => void;
  widthOf: (text: string, scale?: number) => number;
  /** `text` in lines of at most `wide` dots: broken between words, a word too long for one after its hyphens, and only then anywhere. */
  wrapped: (text: string, wide: number) => string[];
};

/** `text` in the parts a line may be broken between, each hyphen with what is before it. */
export const breakable = (text: string): string[] =>
  text.match(/[^ -]*-|[^ -]+/g) ?? [];

/** `word` in parts of at most `most` letters. */
function cut(word: string, most: number): string[] {
  if (word.length <= most) return [word];
  const parts: string[] = [];
  for (const part of breakable(word)) {
    const last = parts.at(-1);
    if (last !== undefined && last.length + part.length <= most) {
      parts[parts.length - 1] = last + part;
      continue;
    }
    for (let at = 0; at < part.length; at += most) {
      parts.push(part.slice(at, at + most));
    }
  }
  return parts;
}

export function fontOf(face: Face): Font {
  const { wide, tall, stem, bar, leans } = face;
  const cell = wide + Number(leans);
  const pitch = cell + 1;
  const glyphs = new Map<string, Canvas>();
  const rather = [
    ...(tall < 7 ? [LATIN_LOW] : []),
    // Such a letter has no dot in its middle, but two.
    ...((wide - stem) % 2 === 1 ? [LATIN_EVEN] : []),
  ];

  const across = (x: number): number => Math.round((x * (wide - stem)) / 4);
  const down = (y: number): number => Math.round((y * (tall - bar)) / 6);
  const drawn = (letter: string): Canvas => {
    const glyph = canvasOf(cell, tall + 1);
    const pen = (x: number, y: number): void => {
      const lean = leans && y < tall / 2 ? 1 : 0;
      fill(glyph, { x: x + lean, y, wide: stem, tall: bar }, 1);
    };
    for (const stroke of strokesOf(letter, face, rather)) {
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
    perLetter: pitch,
    leading: tall + Math.max(3, Math.round(tall / 2.4)),
    glyph,
    widthOf,
    write: (canvas, text, at, { ink, align = 'left', times = 1, shadow }) => {
      const long = widthOf(text, times);
      const share = { left: 0, middle: 0.5, right: 1 }[align];
      const left = Math.round(at.x - long * share);
      const put = (x: number, y: number, letter: string, of: number): void => {
        const picture = glyphIn(letter, of);
        if (times === 1) lay(canvas, picture, { x, y });
        else {
          layStretched(canvas, picture, {
            x,
            y,
            wide: picture.wide * times,
            tall: picture.tall * times,
          });
        }
      };
      for (let n = 0; n < text.length; n += 1) {
        const letter = text.charAt(n);
        if (letter === ' ') continue;
        const x = left + n * pitch * times;
        if (shadow !== undefined) put(x + times, at.y + times, letter, shadow);
        put(x, at.y, letter, ink);
      }
    },
    wrapped: (text, long) => {
      const lines: string[] = [];
      const most = Math.max(1, Math.floor((long + 1) / pitch));
      for (const word of text.split(' ')) {
        const [first = '', ...rest] = cut(word, most);
        const last = lines.at(-1);
        const joined = last === undefined ? first : `${last} ${first}`;
        if (last !== undefined && joined.length <= most) {
          lines[lines.length - 1] = joined;
        } else lines.push(first);
        lines.push(...rest);
      }
      return lines;
    },
  };
}
