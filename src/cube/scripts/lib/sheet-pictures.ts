/** Pinned sheets, painted as pictures. Runs in a browser, which `painted.ts` opens. */
import { JOTTED_ON } from '@/cube/shared/backend-protocol';
import {
  drawInk,
  type DrawnThere,
  drawSheet,
} from '@/cube/pages/cube/index.node-safe';

/** What a picture of a sheet is: its MIME type, and how many pixels it has to a unit of the sheet. */
export type Picture = { type: 'image/png' | 'image/webp'; pixels: number };

/** The data URLs of a picture of each of `sheets`, as the wall has it but for the pin. */
export const sheetPictures = (
  sheets: readonly DrawnThere[],
  { type, pixels }: Picture,
): string[] =>
  sheets.map(({ restroom, drawing }) => {
    const canvas = document.createElement('canvas');
    canvas.width = JOTTED_ON.wide * pixels;
    canvas.height = JOTTED_ON.tall * pixels;
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('No canvas to paint a sheet on');
    drawSheet(context, canvas, restroom);
    drawInk(context, drawing, canvas);
    return canvas.toDataURL(type);
  });
