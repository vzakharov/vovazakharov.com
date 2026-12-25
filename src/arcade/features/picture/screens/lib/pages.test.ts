import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LISTED } from '@/arcade/shared/scores';

import { type Canvas, canvasOf } from '../../canvas';
import { CHIPS } from '../../hardware';
import { type Kit, kitOf } from '../../kit';
import { CHIP_NAMES, designOf, machineOf } from '../../machines.test-kit';
import { drawAsks } from './asks';
import { type Card, cardOf, PAGE_STANDS } from './card';
import { drawScores } from './scores';
import { titleOf } from './title';

const kits = Array.from({ length: 12 }, (_, nth) => {
  const design = designOf(nth + 1);
  return CHIP_NAMES.map((chip) => kitOf(machineOf(design, nth + 1), { chip }));
}).flat();

/** What `paint` leaves of ink past the right and the lower edge of a glass, from its row `from` on, given a canvas that goes on beyond them. */
function spilt(
  { chip }: Kit,
  paint: (canvas: Canvas) => void,
  from = 0,
): number {
  const { wide, tall } = CHIPS[chip];
  const canvas = canvasOf(wide * 2, tall * 2);
  paint(canvas);
  return canvas.dots.filter((ink, at) => {
    const [x, y] = [at % canvas.wide, Math.floor(at / canvas.wide)];
    return ink !== 0 && y >= from && (x >= wide || y >= tall);
  }).length;
}

describe('a card', () => {
  it('has all it says on its glass, on as many pages as that takes', () => {
    for (const kit of kits) {
      const card = cardOf(kit);
      for (let page = 0; page < card.pages; page += 1) {
        const lost = spilt(kit, (canvas) => {
          card.draw(canvas, 'HALF WAY TO NOWHERE', page * PAGE_STANDS + 1);
        });
        assert.equal(lost, 0, `${kit.words.title} on ${kit.chip}`);
      }
    }
  });

  it('shows each of its pages by turns, and then the first again', () => {
    const several = kits.find((kit) => cardOf(kit).pages > 1);
    assert.ok(several !== undefined);
    const card = cardOf(several);
    const pages = Array.from({ length: card.pages + 1 }, (_, page) => {
      const canvas = canvasOf(320, 240);
      // Rows of pictures move with the clock, words with the page alone.
      card.draw(canvas, '', page * PAGE_STANDS);
      return canvas.dots.join('');
    });
    assert.equal(new Set(pages.slice(0, -1)).size, card.pages);
  });
});

/** Every dot of a card late in the time `page` has. */
function lateOn(card: Card, closing: string, page: number): string {
  const canvas = canvasOf(320, 240);
  card.draw(canvas, closing, (page + 0.75) * PAGE_STANDS);
  return canvas.dots.join('');
}

describe('the line that closes a card', () => {
  it('is to be read on every page of it, however few dots there are', () => {
    for (const kit of kits) {
      const card = cardOf(kit);
      for (let page = 0; page < card.pages; page += 1) {
        assert.notEqual(
          lateOn(card, 'PRESS BUTTON', page),
          lateOn(card, 'PRESS BOTTOM', page),
          `${kit.words.title} on ${kit.chip}`,
        );
      }
    }
  });
});

describe('a title', () => {
  it('has whoever made it, and what to press, on its glass', () => {
    const maker = 'CROOKED NILE ELECTRIC GAMES';
    for (const own of kits.slice(0, CHIP_NAMES.length * 3)) {
      const kit = { ...own, words: { ...own.words, maker } };
      const title = titleOf(kit);
      // Higher up, those it is about may be on their way in or out.
      const from = Math.round(CHIPS[kit.chip].tall * 0.8);
      const lost = spilt(
        kit,
        (canvas) => {
          title(canvas, 'PRESS BUTTON', 5.2);
        },
        from,
      );
      assert.equal(lost, 0, `${kit.words.title} on ${kit.chip}`);
    }
  });
});

describe('a question', () => {
  const asked = [
    { says: ['123456', 'KEEP IT FOR 9 CUBLES?'], choices: ['NO', 'YES'] },
    {
      says: ['123456', 'STICK SETS A LETTER, BUTTON THE NEXT'],
      choices: ['W', 'W', 'W'],
    },
    { says: ['123456', 'BETTER SCORES ARE ON IT BY NOW'], choices: [] },
  ].map((asking) => ({ headline: 'HIGH SCORE', chosen: 0, ...asking }));

  it('is whole on every glass, its answers with it', () => {
    for (const kit of kits) {
      for (const asking of asked) {
        const lost = spilt(kit, (canvas) => {
          drawAsks(canvas, kit, asking, 0);
        });
        assert.equal(lost, 0, `${kit.words.title} on ${kit.chip}`);
      }
    }
  });

  it('shows which of its answers is chosen', () => {
    const [asking] = asked;
    assert.ok(asking !== undefined);
    for (const kit of kits) {
      const [no, yes] = [0, 1].map((chosen) => {
        const { wide, tall } = CHIPS[kit.chip];
        const canvas = canvasOf(wide, tall);
        drawAsks(canvas, kit, { ...asking, chosen }, 0);
        return canvas.dots.map((ink) => Number(ink !== 0)).join('');
      });
      // By where its line is, for a glass of one colour.
      assert.notEqual(no, yes, `${kit.words.title} on ${kit.chip}`);
    }
  });
});

describe('a table of the best', () => {
  const scores = Array.from({ length: LISTED }, (_, nth) => ({
    who: 'WWW',
    score: 90 - nth,
  }));
  /** Where there is ink on the glass of `kit` at `seconds`, whatever its colour. */
  const inked = (kit: Kit, seconds: number, own?: number): string => {
    const { wide, tall } = CHIPS[kit.chip];
    const canvas = canvasOf(wide, tall);
    drawScores(canvas, kit, { show: 'scores', scores, own, seconds });
    return canvas.dots.map((ink) => Number(ink !== 0)).join('');
  };

  it('has the row just signed blink in any place, on a glass of one colour too', () => {
    for (const kit of kits) {
      const plain = inked(kit, 0);
      const seen = scores.map((_, own) => inked(kit, 0, own));
      assert.equal(
        new Set([plain, ...seen]).size,
        LISTED + 1,
        `${kit.words.title} on ${kit.chip}`,
      );
      assert.equal(inked(kit, 0.5, 0), plain);
    }
  });
});
