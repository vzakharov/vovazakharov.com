import {
  type Box,
  type Canvas,
  clamp,
  dot,
  fill,
  frame,
  lay,
  type Span,
  type Spot,
} from '../../canvas';
import { INK } from '../../colour';
import { CHIPS } from '../../hardware';
import { boardIn, type Kit } from '../../kit';
import { type Scenery, sceneryOf, sprinkle } from '../../scenery';
import { playerSpot, type Shown } from './actors';
import { darken, type Flat, layBodies, layTiles } from './flat';
import { shakeOf } from './sparks';

/** Paints a game on the part of the canvas that is its own. */
export type Painter = (canvas: Canvas, shown: Shown) => void;

/** Lays what is behind a board, gone by as far as `by`. */
type Ground = (canvas: Canvas, field: Box, seconds: number, by: Spot) => void;

const GROUNDS = ['none', 'stars', 'points', 'squares', 'scenery'] as const;

/** What is behind the board: never so light as to be taken for a thing. */
export function groundOf(kit: Kit, cell: Span): Ground {
  const { rolls, design, palette, chip } = kit;
  const { monitor } = CHIPS[chip];
  const isSide = design.laws.pull === 'down';
  const isPlain = monitor !== 'raster' || chip === 'home' || chip === 'office';
  const kind = rolls.weighed<(typeof GROUNDS)[number]>('ground', [
    ['none', 2],
    ['stars', isSide || palette.hour === 'day' ? 0.5 : 2],
    ['points', monitor === 'lcd' ? 0 : 1],
    ['squares', isPlain ? 0 : 2],
    ['scenery', isPlain ? 0 : isSide ? 6 : 2],
  ]);
  const seed = rolls.whole('ground/seed', 0, 9999);
  if (kind === 'stars') {
    const count = rolls.whole('stars', 30, 80);
    return (canvas, field, seconds, by) => {
      const drift = { x: by.x + seconds * 6, y: by.y };
      sprinkle(canvas, field, { count, drift, seconds, seed });
    };
  }
  if (kind === 'points') {
    return (canvas, field, _, by) => {
      const ink = INK.sky + 9;
      for (let y = 0; y < field.tall + cell.tall; y += cell.tall) {
        for (let x = 0; x < field.wide + cell.wide; x += cell.wide) {
          const across = field.x + x - (Math.round(by.x) % cell.wide);
          const down = field.y + y - (Math.round(by.y) % cell.tall);
          dot(canvas, across, down, ink);
        }
      }
    };
  }
  if (kind === 'squares') {
    return (canvas, field, _, by) => {
      const [left, top] = [Math.round(by.x), Math.round(by.y)];
      const { wide, tall } = cell;
      const [fromX, fromY] = [Math.floor(left / wide), Math.floor(top / tall)];
      for (let row = 0; row <= field.tall / tall + 1; row += 1) {
        for (let column = 0; column <= field.wide / wide + 1; column += 1) {
          const isOdd = (row + fromY + column + fromX) % 2 !== 0;
          const x = field.x + (fromX + column) * wide - left;
          const y = field.y + (fromY + row) * tall - top;
          fill(canvas, { x, y, wide, tall }, INK.sky + (isOdd ? 4 : 2));
        }
      }
    };
  }
  if (kind === 'none') return () => undefined;
  const scenery = rolls.weighed<Scenery>(
    'ground/scenery',
    isSide
      ? [
          ['hills', 3],
          ['town', 3],
          ['space', 1],
          ['mist', 2],
        ]
      : [
          ['mist', 3],
          ['quilt', 2],
          ['space', 2],
          ['well', 1],
        ],
  );
  const most = palette.hour === 'day' ? 0.7 : 0.4;
  let drawn: Canvas | null = null;
  return (canvas, field) => {
    drawn ??= sceneryOf(scenery, rolls.under('ground'), field, most);
    lay(canvas, drawn, field);
  };
}

/** Where a board larger than the field is, so that the player is in the middle of it as far as its edges let. */
export function following(
  { design }: Kit,
  field: Box,
  cell: Span,
  { x, y }: Spot,
): Spot {
  const { board, laws } = design;
  const both = laws.edges === 'wrap' || laws.edges === 'twist';
  const along = (
    at: number,
    side: number,
    room: number,
    many: number,
    isRound: boolean,
  ): number => {
    const wanted = room / 2 - at * side;
    const least = room - many * side;
    if (isRound) return wanted;
    return least > 0 ? least / 2 : clamp(wanted, least, 0);
  };
  const isRoundAcross = both || laws.edges === 'tube';
  return {
    x: Math.round(
      field.x + along(x, cell.wide, field.wide, board.wide, isRoundAcross),
    ),
    y: Math.round(field.y + along(y, cell.tall, field.tall, board.tall, both)),
  };
}

/** The whole board from above, or from the side. */
export function aboveOf(kit: Kit): Painter {
  const { layout, design } = kit;
  const { field, cell } = layout;
  const own = boardIn(layout, design.board);
  const ground = groundOf(kit, cell);
  const isOpen = design.laws.edges !== 'wall' || design.board.wall === 0;
  const spare = {
    x: own.x - 1,
    y: own.y - 1,
    wide: own.wide + 2,
    tall: own.tall + 2,
  };
  return (canvas, shown) => {
    const { seconds, marks } = shown.scene;
    const shake = shakeOf(marks);
    const flat: Flat = {
      origin: {
        x: own.x + Math.round(shake.x * cell.wide),
        y: own.y + Math.round(shake.y * cell.tall),
      },
      cell,
      field: own,
    };
    ground(canvas, own, seconds, { x: 0, y: 0 });
    if (isOpen && (own.wide < field.wide || own.tall < field.tall)) {
      frame(canvas, spare, INK.dim);
    }
    layTiles(canvas, kit, shown.scene, flat);
    layBodies(canvas, kit, shown, flat);
    darken(canvas, kit, shown, flat);
  };
}

/** Part of the board from near by, and all of it, small, in a corner. */
export function nearOf(kit: Kit): Painter {
  const { layout, design, rolls, palette, cast } = kit;
  const { field, cell: whole } = layout;
  const larger = rolls.among('larger', [1.5, 1.75, 2]);
  const cell = {
    wide: Math.round(whole.wide * larger),
    tall: Math.round(whole.tall * larger),
  };
  const ground = groundOf(kit, cell);
  const { wide, tall } = design.board;
  const [dotWide, dotTall] = [whole.wide > 6 ? 2 : 1, whole.tall > 6 ? 2 : 1];
  const map: Box = {
    x: field.x + field.wide - wide * dotWide - 5,
    y: field.y + 4,
    wide: wide * dotWide + 2,
    tall: tall * dotTall + 2,
  };
  return (canvas, shown) => {
    const { scene, actors } = shown;
    const spot = playerSpot(scene, actors);
    const origin = following(kit, field, cell, spot);
    const flat: Flat = { origin, cell, field };
    const by = {
      x: ((field.x - origin.x) * 1) / 2 + 9999 * cell.wide,
      y: ((field.y - origin.y) * 1) / 2 + 9999 * cell.tall,
    };
    ground(canvas, field, scene.seconds, by);
    layTiles(canvas, kit, scene, flat);
    layBodies(canvas, kit, shown, flat);
    darken(canvas, kit, shown, flat);
    fill(canvas, map, INK.black);
    frame(canvas, map, INK.dim);
    const isDark = design.laws.dark > 0;
    for (let cellAt = 0; cellAt < wide * tall && !isDark; cellAt += 1) {
      const kind = scene.world.tiles[cellAt] ?? 0;
      if (kind === 0 || cast[kind]?.reach === 0.55) continue;
      const box = {
        x: map.x + 1 + (cellAt % wide) * dotWide,
        y: map.y + 1 + Math.floor(cellAt / wide) * dotTall,
        wide: dotWide,
        tall: dotTall,
      };
      fill(canvas, box, palette.rowOf(kind) * 8 + 2);
    }
    for (const { x, y, row, member } of actors) {
      if (isDark && member.id !== 0) continue;
      const box = {
        x: map.x + 1 + Math.floor(x * dotWide - 0.5),
        y: map.y + 1 + Math.floor(y * dotTall - 0.5),
        wide: 2,
        tall: 2,
      };
      fill(canvas, box, member.id === 0 ? INK.white : row * 8 + 1);
    }
  };
}
