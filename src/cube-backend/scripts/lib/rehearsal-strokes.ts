/** What a rehearsal's player draws on their sheet of paper, the mouse that draws it, and the buttons that pin it. */
import assert from 'node:assert/strict';
import { z } from 'zod';

import { isSo, once, reads } from './rehearsal-cues';
import type { PlayerPage } from './rehearsal-page';

import { inTurn } from '@/scene/scripts/lib/in-turn';

type Point = readonly [across: number, down: number];

/** A ring of points round a middle, each a share of the sheet. */
const ring = (x: number, y: number, wide: number, tall: number): Point[] =>
  Array.from({ length: 25 }, (_, at) => {
    const turn = (at / 24) * 2 * Math.PI;
    return [x + wide * Math.cos(turn), y + tall * Math.sin(turn)];
  });

/** How far a hand at its ease goes between two of a mouse's moves, as a share of the sheet. */
const MOVE = 0.025;

/** `stroke` with as many points on its straights as a hand would leave there. */
const byHand = (stroke: readonly Point[]): Point[] =>
  stroke.flatMap((from, at) => {
    const to = stroke[at + 1];
    if (to === undefined) return [from];
    const [across, down] = [to[0] - from[0], to[1] - from[1]];
    const moves = Math.max(1, Math.round(Math.hypot(across, down) / MOVE));
    return Array.from(
      { length: moves },
      (_, move): Point => [
        from[0] + (across * move) / moves,
        from[1] + (down * move) / moves,
      ],
    );
  });

/** Somebody in a crown, with a long smile, as a child draws them. */
export const BODY: Point[][] = [
  ring(0.5, 0.3, 0.17, 0.12),
  [
    [0.34, 0.2],
    [0.32, 0.09],
    [0.42, 0.15],
    [0.5, 0.06],
    [0.58, 0.15],
    [0.68, 0.09],
    [0.66, 0.2],
  ],
  [
    [0.5, 0.42],
    [0.5, 0.46],
    [0.26, 0.84],
    [0.74, 0.84],
    [0.5, 0.46],
  ],
  [
    [0.42, 0.56],
    [0.2, 0.5],
    [0.12, 0.62],
  ],
  [
    [0.58, 0.56],
    [0.8, 0.5],
    [0.88, 0.62],
  ],
];
export const FACE: Point[][] = [
  ring(0.43, 0.28, 0.02, 0.014),
  ring(0.57, 0.28, 0.02, 0.014),
  [
    [0.39, 0.33],
    [0.45, 0.37],
    [0.55, 0.37],
    [0.61, 0.33],
  ],
  [
    [0.5, 0.58],
    [0.43, 0.67],
    [0.5, 0.64],
    [0.57, 0.67],
    [0.5, 0.58],
  ],
  [
    [0.5, 0.64],
    [0.5, 0.72],
  ],
];

const rectSchema = z.object({
  left: z.number(),
  top: z.number(),
  width: z.number(),
  height: z.number(),
});

/** Whether a sheet is up in the hands of the player of `page`, to be drawn on: on its way it takes no ink. */
export const isSheetUp = async (page: PlayerPage): Promise<boolean> =>
  isSo(
    page,
    `(() => {
      const ink = document.querySelector('dialog[open] canvas');
      return ink !== null && getComputedStyle(ink).visibility === 'visible';
    })()`,
  );

/** Resolves once `isSheetUp`, with hands there to hold the sheet. */
export async function sheetIsUp(page: PlayerPage): Promise<void> {
  await once(async () => isSheetUp(page), 'The sheet never came up');
  assert.ok(
    await isSo(
      page,
      `document.querySelector('dialog[class*="flat"]') === null`,
    ),
    'the sheet lies on a desk, with hands there to hold it',
  );
}

/** Draws `strokes` on the sheet before the player of `page`, with the mouse. */
export async function drawnOn(
  page: PlayerPage,
  strokes: readonly Point[][],
): Promise<void> {
  const { left, top, width, height } = await page.evaluate(
    `(() => {
      const [, wet] = document.querySelectorAll('dialog[open] canvas');
      return wet.getBoundingClientRect().toJSON();
    })()`,
    rectSchema,
  );
  const mouse = async (type: string, [across, down]: Point) =>
    page.send('Input.dispatchMouseEvent', {
      type,
      x: left + across * width,
      y: top + down * height,
      button: 'left',
      buttons: type === 'mouseReleased' ? 0 : 1,
      clickCount: 1,
    });
  await inTurn(strokes, async (stroke) => {
    const [first, last] = [stroke[0], stroke.at(-1)];
    assert.ok(first && last);
    // Sent all at once, since a page answers a move no sooner than its next frame.
    await Promise.all([
      mouse('mousePressed', first),
      ...byHand(stroke).map(async (point) => mouse('mouseMoved', point)),
      mouse('mouseReleased', last),
    ]);
  });
}

/** The button that pins the sheet in the hands, as page source; undefined there until it may be pressed. */
export const PIN_BUTTON = `[...document.querySelectorAll('dialog[open] button:enabled')].find(({ textContent }) => textContent.includes('for good'))`;

/** Has the player of `page` press `PIN_BUTTON`, and answer what that asks them by the button that starts with `says`, once `asked` has run. */
export async function answersPinning(
  page: PlayerPage,
  says: string,
  asked: () => Promise<void>,
): Promise<void> {
  await page.evaluate(`${PIN_BUTTON}.click()`, z.unknown());
  await reads(page, 'Before it goes up');
  await asked();
  await page.evaluate(
    `[...document.querySelectorAll('dialog[aria-labelledby="pin-consent"] button')].find(({ textContent }) => textContent.startsWith(${JSON.stringify(says)})).click()`,
    z.unknown(),
  );
}
