import { HEADINGS } from '@/arcade/shared/headings';

import {
  type Box,
  type Canvas,
  canvasOf,
  dot,
  inRow,
  modulo,
  type Spot,
} from '../../canvas';
import { INK, SLOT } from '../../colour';
import type { Kit, Member } from '../../kit';
import type { Gaze, Seen, Sight } from '../model/sight';
import { type Shown, tailOf } from './actors';
import { gleamOf, layGleam, writtenOver } from './cues';
import { eachPlace } from './flat';
import { sparksOf } from './sparks';
import type { Surface } from './surface';

/** How far off what is on each dot of a canvas is, for what is laid on it next. */
export type Depths = Float32Array;

/** Something that stands on the board and is turned to whoever looks. */
type Stander = Spot & {
  /** How far its foot is over the board, in cells. */
  high: number;
  /** How many cells it is across, and how tall for that. */
  reach: number;
  squat: number;
  row: number;
  flip: boolean;
  /** Whose it is; null for a part of the player's tail. */
  member: Member | null;
  /** Its picture, as many dots each way as asked, `turn` being how far round a view turns it there. */
  picture: (side: number, turn: number) => Canvas;
};

/** Lays `picture` in `box` wherever nothing nearer than `far` is. */
function layDeep(
  { dots, wide, tall }: Canvas,
  picture: Canvas,
  box: Box,
  { row, flip }: { row: number; flip: boolean },
  far: number,
  depths: Depths | null,
): void {
  const [left, top] = [Math.round(box.x), Math.round(box.y)];
  const across = Math.max(1, Math.round(box.wide));
  const along = Math.max(1, Math.round(box.tall));
  const to = Math.min(across, wide - left);
  const last = Math.min(along, tall - top);
  for (let y = Math.max(0, -top); y < last; y += 1) {
    const taken = Math.floor(((y + 0.5) * picture.tall) / along) * picture.wide;
    for (let x = Math.max(0, -left); x < to; x += 1) {
      const from = Math.floor(((x + 0.5) * picture.wide) / across);
      const slot =
        picture.dots[taken + (flip ? picture.wide - 1 - from : from)];
      if (slot === undefined || slot === 0) continue;
      const at = (top + y) * wide + left + x;
      if (depths !== null && (depths[at] ?? 0) < far) continue;
      dots[at] = inRow(slot, row);
    }
  }
}

/** Past this many dots a picture is drawn as large and stretched, for each size it is drawn at is kept. */
const LARGEST = 26;

/** A bead of a tail, in the inks of whoever it is of. */
function beadOf(side: number): Canvas {
  const bead = canvasOf(side, side);
  for (let y = 0; y < side; y += 1) {
    for (let x = 0; x < side; x += 1) {
      const [dx, dy] = [(x + 0.5) / side - 0.5, (y + 0.5) / side - 0.5];
      const far = dx * dx + dy * dy;
      if (far < 0.24) dot(bead, x, y, far < 0.1 ? SLOT.main : SLOT.shade);
    }
  }
  return bead;
}

/** All of a scene that stands: what lies in cells and does not fill them, the tail and the bodies. */
function standersOf(
  kit: Kit,
  { scene, actors }: Shown,
  isSquat: boolean,
): Stander[] {
  const { sheet, cast, palette } = kit;
  const { game, world, seconds } = scene;
  const standers: Stander[] = [];
  for (let cell = 0; cell < game.cells; cell += 1) {
    const kind = world.tiles[cell] ?? 0;
    const member = cast[kind];
    if (kind === 0 || member === undefined || member.texture !== null) continue;
    const [column, row] = [cell % game.wide, Math.floor(cell / game.wide)];
    const x = column + 0.5;
    const y = row + 0.5;
    const step = Math.floor(seconds * 5 + column + row * 2) % 4;
    standers.push({
      x,
      y,
      high: 0,
      reach: member.reach * 0.92,
      squat: 1,
      row: palette.rowOf(kind),
      flip: false,
      member,
      picture: (side) =>
        sheet.drawn(
          member.thing,
          { step, heading: 8 },
          { wide: side, tall: side },
        ),
    });
  }
  for (const { x, y } of tailOf(scene)) {
    standers.push({
      x,
      y,
      high: 0,
      reach: 0.7,
      squat: 1,
      row: palette.rowOf(0),
      flip: false,
      member: null,
      picture: beadOf,
    });
  }
  for (const actor of actors) {
    if (actor.isHidden) continue;
    const { member, step, heading, x, y, row, flip } = actor;
    const isRound = sheet.facing(member.thing) === 'round';
    standers.push({
      x,
      y,
      high: 0,
      reach: member.reach * 1.1,
      // What is seen from above lies on the floor rather than stands on it.
      squat: isRound && isSquat ? 0.7 : 1,
      row,
      flip,
      member,
      picture: (side, turn) =>
        sheet.drawn(
          member.thing,
          {
            step,
            heading: isRound
              ? modulo(
                  heading + Math.round((turn / (2 * Math.PI)) * HEADINGS),
                  HEADINGS,
                )
              : heading,
          },
          { wide: side, tall: side },
        ),
    });
  }
  return standers;
}

type Stood = { surface: Surface; depths: Depths | null; sight: Sight };

/** Stands everything on a board seen by `gaze`, the farthest first. */
export function layStanding(
  canvas: Canvas,
  kit: Kit,
  shown: Shown,
  { holds, swell, leaves, isOnce }: Gaze,
  { sight, surface, depths }: Stood,
): void {
  const { scene } = shown;
  const isSquat = holds === 'squat';
  const actors = shown.actors.filter(({ member }) => member.id !== leaves);
  const placed = standersOf(kit, { ...shown, actors }, isSquat).flatMap(
    (one) => {
      if (surface.isDark(one.x, one.y)) return [];
      const found: Array<{ one: Stander; seen: Seen }> = [];
      const put = ({ x, y }: Spot): void => {
        const seen = sight(x, y, one.high);
        if (seen !== null) found.push({ one, seen });
      };
      if (isOnce) put(one);
      else eachPlace(kit, scene, one, put);
      return found;
    },
  );
  placed.sort((a, b) => b.seen.far - a.seen.far);
  for (const { one, seen } of placed) {
    const { x, y, size, far, turn = 0 } = seen;
    const { reach, squat, row, flip } = one;
    const side = Math.max(3, reach * size * swell);
    const picture = one.picture(Math.min(LARGEST, Math.round(side)), turn);
    const tall = side * squat;
    // It stands with its foot a little before the middle of where it is.
    const foot = isSquat ? y + size * 0.12 * reach : y + tall / 2;
    layDeep(
      canvas,
      picture,
      { x: x - side / 2, y: foot - tall, wide: side, tall },
      { row, flip },
      far - 0.45,
      depths,
    );
    const gleam =
      one.member === null ? null : gleamOf(one.member, one, scene.seconds);
    if (gleam === null || side < 7) continue;
    const at = { x: x + side * 0.25, y: foot - tall * 0.75 };
    layGleam(canvas, at, Math.min(5, side * 0.3), gleam);
  }
  for (const spark of sparksOf(kit, scene.marks)) {
    const seen = sight(spark.x, spark.y, 0.4);
    if (seen === null || surface.isDark(spark.x, spark.y)) continue;
    const side = Math.max(1, Math.round(spark.size * seen.size));
    for (let n = 0; n < side * side; n += 1) {
      dot(
        canvas,
        Math.round(seen.x) + (n % side),
        Math.round(seen.y) + Math.floor(n / side),
        spark.ink,
      );
    }
  }
  for (const pop of writtenOver(kit, shown)) {
    const seen = sight(pop.x, pop.y, 1);
    if (seen === null) continue;
    kit.font.write(canvas, pop.text, seen, {
      ink: pop.ink,
      align: 'middle',
      shadow: INK.box,
    });
  }
}
