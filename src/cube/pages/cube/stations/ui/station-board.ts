import { scriptOf } from '@/cube/shared/lettering';
import { hex } from '@/cube/shared/lib/colour';
import { ARCH_BOARD } from '@/cube/shared/structure';
import { stationDyes, stationLook } from '@/cube/entities/theme';
import {
  boardFacets,
  type BoardShape,
  CIRCLE_NAME,
  type Facet,
  isCircleInk,
  ownWord,
  placed,
  type Platform,
  type Pose,
  type StationBoard,
  type Stop,
  type WayOn,
} from '@/cube/entities/world';

import { BOARD_WIDE, letteredBoard } from '../../boards';
import type { Boards, Scenery } from '../../mesh';
import { drawStationMap, LINE_DYES, MAP_INK } from './station-map-canvas';

/** The plate with a station's name: 1.6 m by 35 cm on floor 1, over everyone's heads. */
const PLATE: BoardShape = { width: 0.32, height: 0.07, hungAt: 0.365 };
/** The map, as high as an eye. */
const SHEET: BoardShape = { width: 0.32, height: 0.24, hungAt: 0.3 };

/** What draws a station's name on floor `n` on a canvas of `shape` to upload, in the colours the station is done in. */
const plateOf =
  ({ width, height }: BoardShape) =>
  (n: number, { name, seed }: Stop, sign: string): OffscreenCanvas => {
    const [, dark, bright] = stationDyes(stationLook(seed));
    const { canvas, write } = letteredBoard(
      n,
      sign,
      hex(dark),
      hex(bright),
      Math.round((BOARD_WIDE * height) / width),
    );
    write(name, 42, hex(bright), 0.5);
    return canvas;
  };

/** What a board is, and what paints it on floor `n`, its letters rolled as they are on `sign`. */
type Said = {
  shape: BoardShape;
  draw: (n: number, station: Stop, sign: string) => OffscreenCanvas;
};

/** How wide the board is, no more than the wall keeps clear for one, and where its top hangs, level with a name's plate, and how tall a row of it is, all in room sides. */
const WAYS = { wide: PLATE.width, top: 0.4, row: 0.042 };

/** In pixels of its texture: round the rows, a line's colour beside each, a circle line's with an edge, and how far in the words start and end. */
const EDGE = 14;
const STRIPE = { from: 30, wide: 16, short: 12, edge: 4 };
const WORDS = [62, BOARD_WIDE - 34] as const;

/** What goes before and after a line: an arrow on the side it points to. */
const ABOUT = {
  left: ['← ', ''],
  ahead: ['↑ ', ''],
  back: ['↓ ', ''],
  right: ['', ' →'],
} as const satisfies Record<WayOn['pointed'], readonly [string, string]>;

/** What a line is called: by where it goes, or, both ways at once, by what it runs between, which fits a row without the words that say what either is; a circle line, which goes nowhere, by its next station, or as one. */
function called({ inkNumber, ends: [one = '', other] }: WayOn): string {
  const isOneWay = other === undefined;
  if (isCircleInk(inkNumber)) return isOneWay ? `next ${one}` : CIRCLE_NAME;
  return isOneWay ? `to ${one}` : `${ownWord(one)} – ${ownWord(other)}`;
}

/** The board that tells the `ways` on from a station, a row to each: dark on bright, where a name's plate is bright on dark. */
function waysBoard(ways: readonly WayOn[]): Said {
  const pixels = BOARD_WIDE / WAYS.wide;
  const row = Math.round(WAYS.row * pixels);
  const tall = 2 * EDGE + row * ways.length;
  const height = tall / pixels;
  const shape: BoardShape = {
    width: WAYS.wide,
    height,
    hungAt: WAYS.top - height / 2,
  };
  const draw: Said['draw'] = (n, { seed }, sign) => {
    const [, dark, bright] = stationDyes(stationLook(seed));
    const { canvas, block, write } = letteredBoard(
      n,
      sign,
      hex(bright),
      hex(dark),
      tall,
    );
    for (const [nth, way] of ways.entries()) {
      const top = EDGE + nth * row;
      const line = [LINE_DYES[way.inkNumber] ?? dark, 0] as const;
      const stripes = isCircleInk(way.inkNumber)
        ? [[MAP_INK, STRIPE.edge] as const, line]
        : [line];
      for (const [colour, about] of stripes) {
        block(
          hex(colour),
          STRIPE.from - about,
          top + STRIPE.short - about,
          STRIPE.wide + 2 * about,
          row - 2 * STRIPE.short + 2 * about,
        );
      }
      const [before, after] = ABOUT[way.pointed];
      write(
        `${before}${called(way)}${after}`,
        row / 2,
        hex(dark),
        (top + row / 2) / tall,
        {
          span: WORDS,
        },
      );
    }
    return canvas;
  };
  return { shape, draw };
}

const SAID = {
  name: { shape: PLATE, draw: plateOf(PLATE) },
  arch: { shape: ARCH_BOARD, draw: plateOf(ARCH_BOARD) },
} as const satisfies Record<string, Said>;

/** The map of a platform's line. */
const mapBoard = ({ chart }: Platform): Said => ({
  shape: SHEET,
  draw: (n, station, sign) => drawStationMap(scriptOf(n, sign), station, chart),
});

function saidBy(board: StationBoard): Said {
  if (board.says === 'ways') return waysBoard(board.ways);
  return board.says === 'map' ? mapBoard(board.platform) : SAID[board.says];
}

/** How many plates with a station's name hang by turns, the same but for which letters are botched. */
const PLATES = 3n;

/** A texture of its own for every board that is not another over again. */
const boardId = (board: StationBoard): string =>
  [
    'station',
    board.says,
    ...board.station.at,
    // A name hangs in every other room.
    ...(board.says === 'name'
      ? [String(((board.room.x + board.room.y) / 2n) % PLATES)]
      : []),
    ...(board.says === 'ways'
      ? board.ways.map((way) => `${way.pointed} ${called(way)}`)
      : []),
    ...(board.says === 'map'
      ? board.platform.onward.map(
          ({ name, inkNumber }) => `${name} ${String(inkNumber)}`,
        )
      : []),
  ].join('/');

/** What of their stations the boards `hung` say, as an eye at `pose` sees them, packed by `paper`: those that say the same under one texture. */
export const stationBoards = (
  pose: Pose,
  hung: readonly StationBoard[],
  paper: (facets: readonly Facet[]) => Scenery,
): Boards[] =>
  [...Map.groupBy(hung, boardId)].flatMap(([id, boards]) => {
    const [first] = boards;
    if (first === undefined) return [];
    const { room: stands, station } = first;
    const { shape, draw } = saidBy(first);
    return [
      {
        id,
        image: () => draw(stands.n, station, id),
        scenery: paper(
          boards.flatMap(({ room, mount }) =>
            boardFacets(mount, shape, room, placed(pose, room)),
          ),
        ),
      },
    ];
  });
