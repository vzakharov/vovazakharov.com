import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { crowdedOn, machineOf } from '../../machine/index.test-only';
import type { Font } from '../../type';
import { kitOf } from './kit';

/** The ten digits and the 26 letters. */
const LETTERS = Array.from({ length: 36 }, (_, nth) =>
  nth.toString(36).toUpperCase(),
);

const drawnBy = (font: Font): string[] =>
  LETTERS.map((letter) => font.glyph(letter).dots.join(''));

/** Every face of small letters that so many machines' dice come to, each once. */
function facesOf(machines: number): Font[] {
  const design = crowdedOn(24, 18);
  const faces = new Map<string, Font>();
  for (let number = 0; number < machines; number += 1) {
    const { font, fine } = kitOf(machineOf(design, number));
    for (const face of [font, fine]) faces.set(drawnBy(face).join('/'), face);
  }
  return [...faces.values()];
}

/** How many dots two letters are apart. */
function apart(font: Font, one: string, other: string): number {
  const dots = font.glyph(other).dots;
  return font.glyph(one).dots.filter((dot, at) => dot !== dots[at]).length;
}

describe('the letters of a machine’s ROM', () => {
  const faces = facesOf(400);

  it('come in many faces', () => {
    assert.ok(faces.length > 20, String(faces.length));
  });

  it('are each told from every other', () => {
    for (const font of faces) {
      for (const [nth, one] of LETTERS.entries()) {
        for (const other of LETTERS.slice(nth + 1)) {
          const far = apart(font, one, other);
          assert.ok(far >= 2, `${one}${other} in ${String(font.tall)}`);
        }
      }
    }
  });

  it('are plainly told where a word hangs on it', () => {
    for (const font of faces) {
      for (const [one, other] of ['B8', 'MN', 'VU', 'I1', 'S8'].map(
        (pair) => [pair.charAt(0), pair.charAt(1)] as const,
      )) {
        const far = apart(font, one, other);
        assert.ok(far >= 3, `${one}${other} ${String(far)}`);
      }
    }
  });
});
