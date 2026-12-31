<<<<<<< HEAD
import type { Sized } from '@/kernel/shared/typings';

import { type Drawing, JOTTED_ON } from '@/cube/shared/backend-protocol';
import { type Facet, looseKey, sheetBack } from '@/cube/entities/world';
import { drawInkedSheet, drawSheetBack } from '@/cube/features/paper';
=======
import type { Drawing } from '@/cube/shared/backend-protocol';
import {
  type Facet,
  looseKey,
  SHEET_SIZE,
  sheetBack,
  type SheetCut,
  WHOLE_SHEET,
} from '@/cube/entities/world';
import {
  drawInk,
  drawSheet,
  drawSheetBack,
  type Paints,
  type Print,
} from '@/cube/features/paper';
>>>>>>> origin/main

import type { Boards } from '../../../mesh';
import type { Stage } from '../../../painter';
import type { Mesh, Played } from '../../../room';
import type { SheetInHands } from '../../../start';

/** The textures' width in pixels: about what a sheet takes up of a large screen while it is drawn on. */
const WIDTH = 840;

/** What `paint` draws on paper `cut` so, whole; the smaller levels are that one halved. */
const painted =
  ({ tall }: SheetCut, paint: Paints) =>
  (): OffscreenCanvas => {
    const sized = { width: WIDTH, height: (WIDTH * tall) / SHEET_SIZE.wide };
    const canvas = new OffscreenCanvas(sized.width, sized.height);
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('No 2D canvas to draw a sheet on');
    paint(context, sized);
    return canvas;
  };

/** The whole sheet of key `name`, with `drawing` on its face. */
const jotted = (name: string, drawing: Drawing): Print => ({
  cut: WHOLE_SHEET,
  face: (context, sized) => {
    drawSheet(context, sized, name);
    drawInk(context, drawing, sized);
  },
  back: (context, sized) => {
    drawSheetBack(context, sized, name);
  },
});

/** Keeps on `stage` the sheet of paper in the player's hands, both sides of it: each call puts there a frame's. */
export function heldOn(stage: Stage) {
  let isHeld = false;
  /** What is on the sheet, and how many times that has changed. */
  let last: Drawing | Print | null = null;
  let changes = 0;

  const boardsOf = (
    { stood }: Mesh,
    { sheet, facets, drawing, printed = null }: SheetInHands,
  ): Boards[] => {
    const on = printed ?? drawing;
    if (on !== last) changes += 1;
    last = on;
    const name = looseKey(sheet);
    const { cut, face, back } = printed ?? jotted(name, drawing);
    const held = (faces: readonly Facet[]) =>
      stood(faces.map((facet) => ({ ...facet, surface: 'held' as const })));
    return [
      {
        id: `held/${name}/${String(changes)}`,
<<<<<<< HEAD
        image: painted((context, sized) => {
          drawInkedSheet(context, sized, name, drawing);
        }),
=======
        image: painted(cut, face),
>>>>>>> origin/main
        scenery: held(facets),
      },
      {
        id: `held/${name}/back`,
        image: painted(cut, back),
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
