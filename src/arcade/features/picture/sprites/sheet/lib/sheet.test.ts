import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';
import { type Figure, FIGURES } from '@/arcade/entities/game';

import { sheetOf, type SpriteSheet, type Subject } from './sheet';

const subjectOf = (plan: Figure, key = FIGURES.indexOf(plan)): Subject => ({
  key,
  plan,
  isChanged: false,
  bearing: 'else',
  mount: null,
});

const sheetBy = (
  rest: Partial<Parameters<typeof sheetOf>[0]> = {},
): SpriteSheet =>
  sheetOf(
    {
      eyes: 'big',
      shading: 'flat',
      outline: null,
      tells: 'none',
      stray: 1.3,
      isWire: false,
      ...rest,
    },
    rollsOf('1'),
  );

const STILL = { strides: 0, faces: 0 };

const inksOf = (
  sheet: SpriteSheet,
  subject: Subject,
  side: number,
  pose = STILL,
): number[] => [...sheet.drawn(subject, pose, { wide: side, tall: side }).dots];

const litOf = (inks: readonly number[]): number =>
  inks.filter((ink) => ink !== 0).length;

describe('a sheet of pictures', () => {
  it('has something to show for every figure, large and small', () => {
    const sheet = sheetBy();
    for (const figure of FIGURES) {
      for (const side of [5, 8, 12, 24, 96]) {
        const lit = litOf(inksOf(sheet, subjectOf(figure), side));
        assert.ok(lit > side * side * 0.08, `${figure} ${String(side)}`);
      }
    }
  });

  it('has lines to draw every figure in', () => {
    const sheet = sheetBy({ isWire: true });
    for (const figure of FIGURES) {
      const strokes = sheet.lined(subjectOf(figure), STILL);
      assert.ok(
        strokes.some(({ path }) => path.length > 2),
        figure,
      );
    }
  });

  it('shows no figure as another', () => {
    const sheet = sheetBy();
    const pictures = new Map<string, string>();
    for (const figure of FIGURES) {
      const picture = inksOf(sheet, subjectOf(figure), 16).join('');
      assert.equal(pictures.get(picture), undefined, figure);
      pictures.set(picture, figure);
    }
  });

  it('is the same picture whatever was drawn before it', () => {
    const [fresh, used] = [sheetBy(), sheetBy()];
    for (const figure of FIGURES) inksOf(used, subjectOf(figure), 16);
    for (const figure of FIGURES) {
      const subject = subjectOf(figure);
      const pose = { strides: 3, faces: 5 };
      assert.deepEqual(
        inksOf(used, subject, 16, pose),
        inksOf(fresh, subject, 16, pose),
      );
    }
  });

  it('tells one of a figure from another of the same', () => {
    const sheet = sheetBy();
    const looks = Array.from({ length: 6 }, (_, key) =>
      inksOf(sheet, subjectOf('robot', key), 24).join(''),
    );
    assert.ok(new Set(looks).size > 3);
  });

  it('seats a figure in what it drives, which points where it goes', () => {
    const sheet = sheetBy();
    const afoot = inksOf(sheet, subjectOf('robot', 9), 24).join('');
    for (const [key, mount] of (['kart', 'craft', 'gun'] as const).entries()) {
      const seated = { ...subjectOf('robot', key), mount };
      const looks = [0, 8, 16, 24].map((faces) =>
        inksOf(sheet, seated, 24, { strides: 0, faces }).join(''),
      );
      assert.equal(new Set(looks).size, 4, mount);
      assert.ok(!looks.includes(afoot), mount);
    }
  });
});
