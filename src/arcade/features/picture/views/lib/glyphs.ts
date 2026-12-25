import { downOf, eastOf } from '@/arcade/shared/headings';
import { YOU } from '@/arcade/entities/game';

import { type Box, type Canvas, cycled, fill, type Spot } from '../../canvas';
import { INK } from '../../colour';
import { boardIn, type Kit } from '../../kit';
import { type Actor, type Painter, type Playing, tailOf } from './actors';
import { writeOver } from './cues';
import { sparksOf } from './sparks';
import { darkOf } from './surface';

/** What a terminal draws its walls with. */
const MASONRY = ['hash', 'block', 'pipes', 'screen'] as const;

/** What an empty place is. */
const GROUNDS = ['', '', '.'] as const;

/** Two lines from the middle of a cell to each neighbour that is a wall too: north, east, south and west. */
function layPipe(
  canvas: Canvas,
  { x, y, wide, tall }: Box,
  [north, east, south, west]: readonly [boolean, boolean, boolean, boolean],
): void {
  const [middleX, middleY] = [x + (wide >> 1), y + (tall >> 1)];
  const uprights = [
    [north, { x: middleX, y, tall: middleY - y }],
    [south, { x: middleX, y: middleY, tall: y + tall - middleY }],
  ] as const;
  const levels = [
    [west, { x, y: middleY, wide: middleX - x }],
    [east, { x: middleX, y: middleY, wide: x + wide - middleX }],
  ] as const;
  // The dark between the two comes last, so that where pipes meet they are one.
  fill(canvas, { x: middleX - 1, y: middleY - 1, wide: 3, tall: 3 }, INK.dim);
  for (const [thick, ink] of [
    [1, INK.dim],
    [0, INK.back],
  ] as const) {
    for (const [isJoined, arm] of uprights) {
      if (!isJoined) continue;
      const box = { ...arm, x: arm.x - thick, wide: thick * 2 + 1 };
      fill(canvas, box, ink);
    }
    for (const [isJoined, arm] of levels) {
      if (!isJoined) continue;
      const box = { ...arm, y: arm.y - thick, tall: thick * 2 + 1 };
      fill(canvas, box, ink);
    }
  }
}

/** The board in letters, one to a cell, on a machine that has nothing else. */
export function glyphsOf(kit: Kit): Painter {
  const { cast, design, font, goes, layout, rolls } = kit;
  const { cell } = layout;
  const { laws, control } = design;
  const { wide, tall, wall } = design.board;
  const board = boardIn(layout, design.board);
  const masonry = rolls.among('masonry', MASONRY);
  const ground = rolls.among('glyph/ground', GROUNDS);
  const isAimed = control === 'ship' || control === 'turret';
  const isBare = laws.edges !== 'wall' || wall === 0;

  const boxOf = (column: number, row: number): Box => ({
    x: board.x + column * cell.wide,
    y: board.y + row * cell.tall,
    ...cell,
  });
  /** Writes one letter in a cell, or the other way about: the cell lit and the letter dark. */
  const write = (
    canvas: Canvas,
    [column, row]: readonly [number, number],
    letter: string,
    ink: number,
    isTurned = false,
  ): void => {
    const box = boxOf(column, row);
    fill(canvas, box, isTurned ? ink : INK.back);
    const at = {
      x: box.x + ((cell.wide - font.pitch + 1) >> 1),
      y: box.y + ((cell.tall - font.tall) >> 1),
    };
    font.write(canvas, letter, at, { ink: isTurned ? INK.box : ink });
  };

  const layWall = (
    canvas: Canvas,
    { world }: Playing,
    column: number,
    row: number,
    kind: number,
  ): void => {
    const box = boxOf(column, row);
    switch (masonry) {
      case 'hash': {
        write(canvas, [column, row], '#', INK.dim);
        break;
      }
      case 'block': {
        fill(canvas, box, INK.dim);
        break;
      }
      case 'screen': {
        for (let y = box.y; y < box.y + box.tall; y += 1) {
          for (let x = box.x + (y & 1); x < box.x + box.wide; x += 2) {
            canvas.dots[y * canvas.wide + x] = INK.dim;
          }
        }
        break;
      }
      case 'pipes': {
        const isWall = (x: number, y: number): boolean =>
          x >= 0 &&
          y >= 0 &&
          x < wide &&
          y < tall &&
          world.tiles[y * wide + x] === kind;
        layPipe(canvas, box, [
          isWall(column, row - 1),
          isWall(column + 1, row),
          isWall(column, row + 1),
          isWall(column - 1, row),
        ]);
        break;
      }
      default: {
        throw new TypeError(`Not masonry: ${String(masonry satisfies never)}`);
      }
    }
  };

  /** The cell a place is in, in again at the far side where the board goes round; null off it. */
  const cellOf = ({ x, y }: Spot): readonly [number, number] | null => {
    const column = goes.across ? cycled(Math.floor(x), wide) : Math.floor(x);
    const row = goes.along ? cycled(Math.floor(y), tall) : Math.floor(y);
    const isOn = column >= 0 && row >= 0 && column < wide && row < tall;
    return isOn ? [column, row] : null;
  };

  /** Every cell a body fills, one at least. */
  const cellsUnder = ({
    x,
    y,
    member,
  }: Actor): Array<readonly [number, number]> => {
    const many = Math.max(1, Math.round(member.reach * 0.8));
    return Array.from({ length: many * many }, (_, n) =>
      cellOf({
        x: x + (n % many) - (many - 1) / 2,
        y: y + Math.floor(n / many) - (many - 1) / 2,
      }),
    ).filter((one) => one !== null);
  };

  /** Two lines round a board that has no wall of its own. */
  const layRim = (canvas: Canvas): void => {
    const { x, y } = board;
    const long = board.wide + 6;
    const deep = board.tall + 6;
    for (const left of [x - 3, x + board.wide + 1]) {
      fill(canvas, { x: left, y: y - 3, wide: 2, tall: deep }, INK.dim);
    }
    for (const top of [y - 3, y + board.tall + 1]) {
      fill(canvas, { x: x - 3, y: top, wide: long, tall: 2 }, INK.dim);
    }
  };

  /** Which way the player is turned, as a line in the next cell that way. */
  const layAim = (canvas: Canvas, { x, y, heading }: Actor): void => {
    const [dx, dy] = [eastOf(heading), downOf(heading)];
    const next = cellOf({ x: x + dx * 1.2, y: y + dy * 1.2 });
    if (next === null) return;
    const steep = Math.abs(dy) / Math.max(0.01, Math.abs(dx));
    const sign = steep < 0.42 ? '-' : steep > 2.4 ? '|' : null;
    write(canvas, next, sign ?? (dx * dy > 0 ? '\\' : '/'), INK.text);
  };

  return (canvas, shown) => {
    const { scene, actors } = shown;
    const { world, marks } = scene;
    const isDark = darkOf(kit, shown);
    if (isBare) layRim(canvas);
    for (const [at, kind] of world.tiles.subarray(0, wide * tall).entries()) {
      const [column, row] = [at % wide, Math.floor(at / wide)];
      if (isDark(column + 0.5, row + 0.5)) continue;
      const member = cast[kind];
      if (kind === 0 || member === undefined) {
        if (ground !== '') write(canvas, [column, row], ground, INK.dim);
      } else if (member.kind.role === 'ground') {
        layWall(canvas, scene, column, row, kind);
      } else {
        const ink = member.texture === null ? INK.accent : INK.dim;
        write(canvas, [column, row], member.letter, ink);
      }
    }
    for (const spot of laws.tail > 0 ? tailOf(scene) : []) {
      const at = cellOf(spot);
      if (at !== null) write(canvas, at, 'O', INK.text);
    }
    for (const actor of actors) {
      const { member, isHidden, nth, x, y } = actor;
      if (isHidden || isDark(x, y)) continue;
      const isYou = member.id === YOU;
      const letter = nth === null ? member.letter : String(nth % 10);
      for (const at of cellsUnder(actor)) {
        write(canvas, at, letter, INK.text, isYou);
      }
      if (isYou && isAimed) layAim(canvas, actor);
    }
    for (const spark of sparksOf(kit, marks)) {
      const at = cellOf(spark);
      if (at !== null) write(canvas, at, '*', INK.accent);
    }
    writeOver(canvas, kit, shown, ({ x, y }) => ({
      x: board.x + x * cell.wide,
      y: board.y + y * cell.tall,
    }));
  };
}
