/** Pinned sheets, painted as pictures. Runs in a browser, which `painted.ts` opens. */
import { JOTTED_ON } from '@/cube/shared/backend-protocol';
import { drawInk, type DrawnThere, drawSheet } from '@/cube/features/paper';

/** How many pixels of a picture there are to a unit of the sheet. */
const PIXELS = 1.6;

/** The data URLs of a PNG of each of `sheets`, as the wall has it but for the pin. */
export const sheetPictures = (sheets: readonly DrawnThere[]): string[] =>
  sheets.map(({ restroom, drawing }) => {
    const canvas = document.createElement('canvas');
    canvas.width = JOTTED_ON.wide * PIXELS;
    canvas.height = JOTTED_ON.tall * PIXELS;
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('No canvas to paint a sheet on');
    drawSheet(context, canvas, restroom);
    drawInk(context, drawing, canvas);
    return canvas.toDataURL('image/png');
  });
