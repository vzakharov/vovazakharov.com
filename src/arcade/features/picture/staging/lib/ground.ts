import { isSeenInPart } from '@/arcade/entities/game';

import {
  type Box,
  type Canvas,
  canvasOf,
  cycled,
  dot,
  fill,
  lay,
  type Span,
  type Spot,
} from '../../canvas';
import { INK } from '../../colour';
import { CHIPS } from '../../hardware';
import type { Kit } from '../../kit';
import { type Scenery, sceneryOf, sprinkle } from '../../scenery';

/** Lays what is behind a board, gone by as far as `by`. */
export type Ground = (
  canvas: Canvas,
  field: Box,
  seconds: number,
  by: Spot,
) => void;

const GROUNDS = ['none', 'stars', 'points', 'squares', 'scenery'] as const;

/** What is behind the board: never so light as to be taken for a thing. */
export function groundOf(kit: Kit, cell: Span): Ground {
  const { rolls, design, palette, chip } = kit;
  const { monitor } = CHIPS[chip];
  const isSide = design.laws.pull === 'down';
  const isDay = palette.hour === 'day';
  const isPlain = monitor !== 'raster' || chip === 'home' || chip === 'office';
  // Where the player stays in the middle, only a ground that goes by tells of moving.
  const isPast = isSeenInPart(design.board);
  const [dark, light] = [INK.sky + 2, INK.sky + (isPast ? 8 : 4)];
  // The oldest hardware has one black for both.
  const isChequered = [0, 1, 2].some(
    (gun) => palette.colours[dark]?.[gun] !== palette.colours[light]?.[gun],
  );
  const kind = rolls.weighed<(typeof GROUNDS)[number]>('ground', [
    ['none', isPast ? 0 : 2],
    ['stars', monitor === 'led' ? 0 : isSide || isDay ? 0.5 : isPast ? 4 : 2],
    ['points', monitor === 'led' && !isPast ? 0 : 1],
    ['squares', isPlain || (isPast && !isChequered) ? 0 : 2],
    ['scenery', isPlain || isPast ? 0 : isSide ? 6 : 2],
  ]);
  const seed = rolls.whole('ground/seed', 0, 9999);
  if (kind === 'stars') {
    const stars = rolls.whole('stars', 30, 80);
    return (canvas, field, seconds, { x, y }) => {
      const drift = { x: x + seconds * 6, y };
      sprinkle(canvas, field, { stars, drift, seconds, seed });
    };
  }
  if (kind === 'points') {
    const ink = isPast ? INK.dim : INK.sky + 9;
    return (canvas, field, _, by) => {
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
          fill(canvas, { x, y, wide, tall }, isOdd ? light : dark);
        }
      }
    };
  }
  if (kind === 'none') {
    return () => {
      // The dark is ground enough.
    };
  }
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
  const most = isDay ? 0.7 : 0.4;
  let drawn: Canvas | null = null;
  return (canvas, field) => {
    drawn ??= sceneryOf(scenery, rolls.under('ground'), field, most);
    lay(canvas, drawn, field);
  };
}

/** Paints what is round about a board that is not seen from straight above, `turn` being how far round it whoever looks has turned. */
type Backdrop = (
  canvas: Canvas,
  box: Box,
  seconds: number,
  turn: number,
) => void;

/** What stands on a horizon, or fills a sky that has none. */
export function backdropOf(kit: Kit, hasHorizon: boolean): Backdrop {
  const { rolls, palette, chip } = kit;
  const dice = rolls.under('backdrop');
  const isPlain = CHIPS[chip].monitor !== 'raster' || chip === 'office';
  const scenery = isPlain
    ? 'none'
    : dice.weighed<Scenery | 'none'>(
        'scenery',
        hasHorizon
          ? [
              ['hills', 3],
              ['town', 3],
              ['mist', 2],
              ['none', 1],
            ]
          : [
              ['space', 4],
              ['mist', 2],
              ['bands', 1],
              ['quilt', 1],
              ['none', 3],
            ],
      );
  const seed = dice.whole('seed', 0, 9999);
  const most = palette.hour === 'day' ? 1 : hasHorizon ? 0.8 : 0.45;
  let drawn: Canvas | null = null;
  return (canvas, box, seconds, turn) => {
    if (scenery !== 'none') {
      drawn ??= sceneryOf(scenery, dice, box, most);
      if (turn === 0) lay(canvas, drawn, box);
      else {
        // Laid twice over, for one end of it follows on the other.
        const part = canvasOf(box.wide, box.tall);
        const gone = Math.round(cycled(turn, 1) * box.wide * 2) % box.wide;
        lay(part, drawn, { x: -gone, y: 0 });
        lay(part, drawn, { x: box.wide - gone, y: 0 });
        lay(canvas, part, box);
      }
    }
    if (scenery === 'none' || scenery === 'space' || scenery === 'mist') {
      sprinkle(canvas, box, {
        stars: 46,
        drift: {
          x: -turn * box.wide * 2 + (hasHorizon ? 0 : seconds * 5),
          y: 0,
        },
        seconds,
        seed,
      });
    }
  };
}
