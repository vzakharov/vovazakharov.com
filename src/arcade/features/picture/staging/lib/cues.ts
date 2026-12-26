import { YOU } from '@/arcade/entities/game';

import { type Canvas, cycled, dot, fill, type Spot } from '../../canvas';
import type { Member } from '../../cast';
import { INK } from '../../colour';
import type { Kit } from '../../kit';
import type { Lofty } from '../model/sight';
import type { Shown } from './actors';
import { type Pop, popsOf } from './sparks';

/** For how many ticks of a round the player is pointed out. */
const POINTED = 70;

/** A word over the player, all the bodies they are of, and an arrow down to them, while a round is new or they are new in it. */
function pointersOf(
  { font, layout, sheet, view }: Kit,
  { scene, tally, actors }: Shown,
): Pop[] {
  // Out of the player's own eyes there is nobody to point at.
  if (view === 'cockpit') return [];
  const { ticks, safe } = tally;
  const isNew = ticks <= POINTED || safe;
  // Where nothing else of the player's own is seen, the arrow stays.
  const isKept = sheet.tells === 'hollow' || view === 'raised';
  if ((!isNew && !isKept) || scene.over !== null) return [];
  const yours = actors.filter(({ member }) => member.id === YOU);
  const [you] = yours;
  if (you === undefined) return [];
  const [xs, ys] = [yours.map(({ x }) => x), yours.map(({ y }) => y)];
  const [top, foot] = [Math.min(...ys), Math.max(...ys)];
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  // Letters are as large on a small board as on a large one, and have to clear it.
  const line = font.leading / layout.cell.tall;
  const hop = isNew ? Math.abs(Math.sin(scene.seconds * 6)) * 0.35 : 0.1;
  // From behind the player there is always room over them.
  const isBelow = view !== 'chase' && top < line * 2 + 1.2;
  const near = you.member.reach / 2 + hop;
  const [y, arrow, word] = isBelow
    ? [foot, -near, -near - line]
    : [top, near + line, near + line * 2];
  const isLit = !isNew || Math.floor(scene.seconds * 6) % 2 === 0;
  const ink = isLit ? INK.text : INK.accent;
  const pointer = { x, y, loft: arrow, text: isBelow ? '▲' : '▼', ink };
  return isNew ? [pointer, { x, y, loft: word, text: 'YOU', ink }] : [pointer];
}

/** Writes over a board what points the player out, and scores as they rise, each where `placeOf` has its place. */
export function writeOver(
  canvas: Canvas,
  kit: Kit,
  shown: Shown,
  placeOf: (at: Lofty) => Spot | null,
): void {
  const { font, isWire } = kit;
  for (const { text, ink, ...written } of popsOf(kit, shown.scene.marks)) {
    const at = placeOf(written);
    if (at === null) continue;
    font.write(canvas, text, at, { ink, align: 'middle', shadow: INK.box });
  }
  for (const { text, ink, ...written } of pointersOf(kit, shown)) {
    const at = placeOf(written);
    if (at === null) continue;
    // Whatever it comes to be over, the word is on its own ground.
    const wide = font.widthOf(text) + 3;
    const plate = {
      x: at.x - wide / 2,
      y: at.y - 1,
      wide,
      tall: font.tall + 2,
    };
    if (!isWire && text.length > 1) fill(canvas, plate, INK.box);
    font.write(canvas, text, at, { ink, align: 'middle', shadow: INK.box });
  }
}

/** How long it is from one gleam to the next, and how long one lasts, in seconds. */
const [EVERY, LASTS] = [1.7, 0.28];

/** How far along its gleam is on what the player wants, from 0 to 1; null while it has none. One gleams after another. */
export function gleamOf(
  { thing, reach }: Member,
  { x, y }: Spot,
  seconds: number,
): number | null {
  if (thing.bearing !== 'want' || reach < 0.7) return null;
  const turn = cycled(seconds + x * 0.13 + y * 0.21, EVERY);
  return turn < LASTS ? turn / LASTS : null;
}

/** A star of light at `at`, its arms at their longest `reach` dots. */
export function layGleam(
  canvas: Canvas,
  { x, y }: Spot,
  reach: number,
  share: number,
): void {
  const [middleX, middleY] = [Math.round(x), Math.round(y)];
  const arm = Math.round(reach * Math.sin(share * Math.PI));
  for (let n = -arm; n <= arm; n += 1) {
    dot(canvas, middleX + n, middleY, INK.white);
    dot(canvas, middleX, middleY + n, INK.white);
  }
}
