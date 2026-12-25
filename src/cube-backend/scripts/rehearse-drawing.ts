/**
 * Plays a drawing's whole way to a restroom's wall in the browser, against the
 * cube's Worker on this machine: a player takes the pen they are given on floor
 * 2, another off a deep floor and the sheet of paper that blows about there,
 * draws on it where they stand with both inks, looks at what they carry, on a
 * phone as well, carries it to a restroom and pins it in a stall; then another
 * player comes in and sees it hang.
 *
 *   pnpm rehearse:drawing                 # frames to tmp/cube/drawing/
 *   pnpm rehearse:drawing --out <dir>     # frames there instead
 *   pnpm rehearse:drawing --floor 27      # the deep floor
 *
 * It takes ports 3000 and 8787, as `rehearse-cube.ts` does.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { z } from 'zod';

import {
  maze,
  pinPriceOf,
  planted,
  restroomBy,
  roomKey,
  type Setting,
} from '@/cube/entities/world';
import {
  lyingIn,
  penLyingIn,
  pinSpotIn,
  welcomeIn,
} from '@/cube/features/decor';
import { sheetIn } from '@/cube/features/happenings';

import { framesIn, FROM, isSo, once } from './lib/rehearsal-cues';
import { entered, entriesOf } from './lib/rehearsal-heard';
import { eyeBy, eyeOn, nthIn, settingsOf } from './lib/rehearsal-places';
import { type PlayerPage, rehearsed } from './lib/rehearsal-rig';

import { flag } from '@/kernel/scripts/lib/argv';
import { say } from '@/kernel/scripts/lib/say';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = framesIn('drawing');
const DEEP_FLOOR = Number(flag('floor') ?? '20');

/** A floor with lab benches, which one with restrooms has none of. */
const LAB_FLOOR = 17;

/** How far off, in room sides, a player stands from what they pick up: well within an arm's reach. */
const AT_HAND = 0.17;

/** The world's seconds at which the paper is looked for, and how long it is to lie still. */
const LOOKED = (FROM + 600_000) / 1000;
const STILL = 10;

const deep = await settingsOf(DEEP_FLOOR, 60);

const welcome = await welcomeIn(planted);
const penOf = (setting: Setting) =>
  penLyingIn(setting, lyingIn(setting, welcome), welcome);
const NOBODYS: ReadonlyMap<string, number> = new Map();
const given = welcome.pen;
const pen = nthIn(await settingsOf(LAB_FLOOR, 60), penOf, 0);
const sheet = nthIn(
  deep,
  (setting) => {
    const [now, later] = [LOOKED, LOOKED + STILL].map((at) =>
      sheetIn(setting, DEEP_FLOOR, at, NOBODYS),
    );
    if (now === null || now === undefined) return null;
    return JSON.stringify(now) === JSON.stringify(later) ? now : null;
  },
  0,
);
const restroom = restroomBy(maze(planted.seed), {
  n: DEEP_FLOOR,
  x: 0n,
  y: 0n,
});
assert.ok(restroom, `Floor ${String(DEEP_FLOOR)} has no restrooms`);
const inside = deep.find(
  ({ room }) => roomKey(room) === roomKey(restroom.room),
);
const spot = inside === undefined ? null : pinSpotIn(inside);
assert.ok(spot, 'The restroom has no place for a drawing');

/** An eye `away` from the place for a drawing, straight before it. */
const eyeAtSpot = (away: number) =>
  eyeOn(
    restroom.room,
    spot.at.u + spot.facing.u * away,
    spot.at.v + spot.facing.v * away,
    [spot.at.u, spot.hungAt, spot.at.v],
  );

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
const BODY: Point[][] = [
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
const FACE: Point[][] = [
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

const RECT = z.object({
  left: z.number(),
  top: z.number(),
  width: z.number(),
  height: z.number(),
});

/** Draws `strokes` on the sheet before the player of `page`, with the mouse. */
async function drawnOn(
  page: PlayerPage,
  strokes: readonly Point[][],
): Promise<void> {
  const { left, top, width, height } = await page.evaluate(
    `(() => {
      const [, wet] = document.querySelectorAll('dialog[open] canvas');
      return wet.getBoundingClientRect().toJSON();
    })()`,
    RECT,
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
    await mouse('mousePressed', first);
    await inTurn(byHand(stroke), async (point) => {
      await mouse('mouseMoved', point);
    });
    await mouse('mouseReleased', last);
  });
}

await rehearsed(async ({ hurry, player }) => {
  await hurry(FROM, 1);
  const page = await player();
  const shoot = async (what: string, by = page): Promise<void> =>
    by.shoot(path.join(FRAMES, `${what}.jpg`));
  const carrying = async (
    isSoOf: (held: { pens: number; hasSheet: boolean }) => boolean,
    missing: string,
  ): Promise<void> =>
    entered(
      page,
      (entry) =>
        entry.about === 'player' &&
        isSoOf({
          pens: entry.pens?.length ?? 0,
          hasSheet: (entry.hauntedSheet ?? null) !== null,
        }),
      missing,
    );
  /** Resolves once the sheet is before the player, or no longer is. */
  const sheetIsOut = async (isOut: boolean): Promise<void> =>
    once(
      async () =>
        isSo(
          page,
          `(document.querySelector('dialog[open] canvas') !== null) === ${String(isOut)}`,
        ),
      isOut ? 'The sheet never came out' : 'The sheet never went away',
    );
  const reads = async (line: string): Promise<void> =>
    once(
      async () => isSo(page, `document.body.innerText.includes('${line}')`),
      `Nothing says “${line}”`,
    );

  // The gift, seen on its desk from the middle of the room, then taken.
  say(`the first pen: ${roomKey(given.room)}`);
  await page.standAt(eyeOn(given.room, 0.5, 0.5, given.at));
  await page.drawn(2);
  await shoot('the-first-pens-desk');
  await page.standAt(eyeBy(given.room, given.at, AT_HAND));
  await page.drawn(2);
  await shoot('the-first-pen');
  await page.press('KeyE');
  await carrying(({ pens }) => pens === 1, 'The first pen was never taken');
  assert.deepEqual(
    (await entriesOf(page)).filter(({ about }) => about === 'pen'),
    [],
    'the first pen is nobody else’s business',
  );

  await page.evaluate('void cube.giveCubles(5000)', z.unknown());
  say(`another: ${roomKey(pen.room)}`);
  await page.standAt(eyeBy(pen.room, pen.found.at, AT_HAND));
  await page.drawn(2);
  await shoot('another-pen');
  await page.press('KeyE');
  await carrying(({ pens }) => pens === 2, 'The other pen was never taken');

  say(`the paper: ${roomKey(sheet.room)}`);
  await hurry(LOOKED * 1000, 0);
  await page.standAt(eyeBy(sheet.room, sheet.found.at, AT_HAND));
  await page.drawn(2);
  await shoot('the-paper');
  await page.press('KeyE');
  await carrying(({ hasSheet }) => hasSheet, 'The paper was never taken');
  // Off the floor, so that the line is of what is next.
  await reads('to draw');
  await page.drawn(2);
  await shoot('the-paper-taken');

  // Drawn on where it was found, the key bringing it out and putting it away.
  await page.press('KeyJ');
  await sheetIsOut(true);
  await drawnOn(page, BODY);
  await page.evaluate(
    `document.querySelectorAll('dialog[open] input[type=radio]')[1].click()`,
    z.unknown(),
  );
  await drawnOn(page, FACE);
  await shoot('drawn-where-it-was-found');
  assert.ok(
    await isSo(page, `!document.body.innerText.includes('for good')`),
    'nothing is pinned outside a restroom',
  );
  await page.press('KeyJ');
  await sheetIsOut(false);

  await page.press('KeyI');
  await reads('2 pens');
  await shoot('carried');
  await page.press('KeyI');

  // The same on a phone, whose button stands in for the key.
  const sized = async (isPhone: boolean): Promise<void> => {
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: isPhone });
    await page.send('Emulation.setDeviceMetricsOverride', {
      ...(isPhone ? { width: 390, height: 780 } : { width: 800, height: 500 }),
      deviceScaleFactor: 1,
      mobile: isPhone,
    });
  };
  await sized(true);
  await page.standAt(eyeAtSpot(0.45));
  await page.drawn(2);
  await shoot('phone');
  await page.evaluate(
    `document.querySelector('button[aria-label^="Draw on"]').click()`,
    z.unknown(),
  );
  await sheetIsOut(true);
  await shoot('phone-sheet');
  await sized(false);

  // In the stall, by the place for it, a press brings out the sheet with the price under it.
  await page.standAt(eyeAtSpot(0.2));
  await reads('to pin');
  await page.drawn(2);
  await shoot('the-place');
  await page.press('KeyE');
  await sheetIsOut(true);
  await reads('for good');
  await shoot('to-be-pinned');
  await page.evaluate(
    `[...document.querySelectorAll('dialog[open] button')]
      .find(({ textContent }) => textContent.includes('for good'))
      .click()`,
    z.unknown(),
  );
  const pinned = roomKey(restroom.room);
  await entered(
    page,
    (entry) =>
      entry.about === 'drawing' &&
      entry.room === pinned &&
      entry.reserved === pinPriceOf(DEEP_FLOOR),
    'The drawing was never pinned',
  );
  await carrying(
    ({ pens, hasSheet }) => pens === 2 && !hasSheet,
    'The sheet never left the pocket',
  );
  say(`pinned in ${pinned}`);
  await sheetIsOut(false);
  await page.drawn(6);
  await shoot('pinned');
  await page.press('KeyI');
  await reads('Held back');
  await shoot('held-back');

  // Out of the stall, so as not to stand before it.
  await page.standAt(eyeBy(sheet.room, sheet.found.at, AT_HAND));
  const other = await player();
  await other.standAt(eyeAtSpot(0.42));
  await other.drawn(8);
  await shoot('seen-by-another', other);
});
