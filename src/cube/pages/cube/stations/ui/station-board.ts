import { scriptOf } from '@/cube/shared/lettering';
import { ARCH_BOARD } from '@/cube/shared/lib/arch';
import { hex } from '@/cube/shared/lib/colour';
import { stationDyes, stationLook } from '@/cube/entities/theme';
import {
  boardFacets,
  type BoardShape,
  type Facet,
  placed,
  type Pose,
  type StationBoard,
  type Stop,
} from '@/cube/entities/world';

import { BOARD_WIDE, letteredBoard } from '../../boards';
import type { Boards, Scenery } from '../../mesh';
import { drawStationMap } from './station-map-canvas';

/** The plate with a station's name: 1.6 m by 35 cm on floor 1, over everyone's heads. */
const PLATE: BoardShape = { width: 0.32, height: 0.07, hungAt: 0.365 };
/** The map, as high as an eye. */
const SHEET: BoardShape = { width: 0.32, height: 0.24, hungAt: 0.3 };

/** What draws a station's name on floor `n` on a canvas of `shape` to upload, in the colours the station is done in. */
const plateOf =
  ({ width, height }: BoardShape) =>
  (n: number, { name, seed }: Stop): OffscreenCanvas => {
    const [, dark, bright] = stationDyes(stationLook(seed));
    const { canvas, write } = letteredBoard(
      n,
      hex(dark),
      hex(bright),
      Math.round((BOARD_WIDE * height) / width),
    );
    write(name, 42, hex(bright), 0.5);
    return canvas;
  };

const SAID = {
  name: { shape: PLATE, draw: plateOf(PLATE) },
  arch: { shape: ARCH_BOARD, draw: plateOf(ARCH_BOARD) },
  map: {
    shape: SHEET,
    draw: (n: number, station: Stop) => drawStationMap(scriptOf(n), station),
  },
} as const;

/** What of their stations the boards `hung` say, as an eye at `pose` sees them, packed by `paper`: each station's under one texture a kind. */
export const stationBoards = (
  pose: Pose,
  hung: readonly StationBoard[],
  paper: (facets: readonly Facet[]) => Scenery,
): Boards[] =>
  [
    ...Map.groupBy(
      hung,
      ({ says, station: { at } }) => `station/${says}/${at.join('/')}`,
    ),
  ].flatMap(([id, boards]) => {
    const [first] = boards;
    if (first === undefined) return [];
    const {
      room: { n },
      says,
      station,
    } = first;
    const { shape, draw } = SAID[says];
    return [
      {
        id,
        image: () => draw(n, station),
        scenery: paper(
          boards.flatMap(({ room, mount }) =>
            boardFacets(mount, shape, room, placed(pose, room)),
          ),
        ),
      },
    ];
  });
