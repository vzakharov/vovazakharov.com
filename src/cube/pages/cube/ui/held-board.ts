import type { Sized } from '@/kernel/shared/typings';

import { type Drawing, JOTTED_ON } from '@/cube/shared/backend-protocol';
import { type Facet, roomKey, sheetBack } from '@/cube/entities/world';

import { drawInk } from '../lib/ink';
import type { SheetInHands } from '../lib/play';
import { drawSheetBack } from '../lib/sheet-back';
import { drawSheet, sheetName } from '../lib/sheet-paper';
import type { Boards } from './board-textures';
import type { Mesh } from './cube-mesh';
import type { Played } from './performed';
import type { Stage } from './stage';

/** The textures' width in pixels: about what a sheet takes up of a large screen while it is drawn on. */
const WIDTH = 840;
const SIZED = {
  width: WIDTH,
  height: (WIDTH * JOTTED_ON.tall) / JOTTED_ON.wide,
};

/** What `paint` draws, whole; the smaller levels are that one halved. */
const painted =
  (paint: (context: OffscreenCanvasRenderingContext2D, sized: Sized) => void) =>
  (): OffscreenCanvas => {
    const canvas = new OffscreenCanvas(SIZED.width, SIZED.height);
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('No 2D canvas to draw a sheet on');
    paint(context, SIZED);
    return canvas;
  };

/** Keeps on `stage` the sheet of paper in the player's hands, both sides of it: each call puts there a frame's. */
export function heldOn(stage: Stage) {
  let isHeld = false;
  /** What is drawn on the sheet, and how many times that has changed. */
  let last: Drawing | null = null;
  let changes = 0;

  const boardsOf = (
    { stood }: Mesh,
    { sheet, facets, drawing }: SheetInHands,
  ): Boards[] => {
    if (drawing !== last) changes += 1;
    last = drawing;
    const name = sheetName({ ...sheet, room: roomKey(sheet.room) });
    const held = (faces: readonly Facet[]) =>
      stood(faces.map((facet) => ({ ...facet, surface: 'held' as const })));
    return [
      {
        id: `held/${name}/${String(changes)}`,
        image: painted((context, sized) => {
          drawSheet(context, sized, name);
          drawInk(context, drawing, sized);
        }),
        scenery: held(facets),
      },
      {
        id: `held/${name}/back`,
        image: painted((context, sized) => {
          drawSheetBack(context, sized, name);
        }),
        scenery: held(sheetBack(facets)),
      },
    ];
  };

  return ({ mesh, lenses }: Played, sheet: SheetInHands | null): void => {
    const isSeen =
      sheet?.facets.every(({ room }) => lenses.has(room.n)) ?? false;
    const boards = isSeen && sheet !== null ? boardsOf(mesh, sheet) : [];
    if (isHeld || boards.length > 0) stage.uploadHeld(boards);
    isHeld = boards.length > 0;
  };
}
