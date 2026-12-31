/**
 * The page laid out for a PDF (`#print`): the whole board on one sheet, whose
 * size the body carries as `data-sheet` for `board pdf` to print at.
 */
import { pick } from '@/kernel/shared/lib/collections';

import { union } from '../../camera/index.ts';
import { required } from '../lib/dom.ts';
import { SHEET_MARGIN, sheetFor } from '../lib/sheet.ts';
import type { Board } from '../model/board.ts';
import { applyCamera } from './viewport.ts';

const JPEG_QUALITY = 0.8;

function hasAlpha(context: CanvasRenderingContext2D): boolean {
  const { width, height } = context.canvas;
  const { data } = context.getImageData(0, 0, width, height);
  for (let at = 3; at < data.length; at += 4) if (data[at] !== 255) return true;
  return false;
}

/**
 * `img` shown from a JPEG, the one format Chromium puts into a PDF as it is:
 * any other is stored there close to uncompressed. A picture with transparency
 * keeps its own format.
 */
function showAsJpeg(
  img: HTMLImageElement,
  context: CanvasRenderingContext2D,
): void {
  const { canvas } = context;
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  context.drawImage(img, 0, 0);
  if (!hasAlpha(context))
    img.src = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

/** Lays the drawn board out on its sheet, everything it paints included: tilted corners, tape, lines. */
export async function layOutSheet(board: Board): Promise<void> {
  const broken = [...document.images].filter((img) => img.naturalWidth === 0);
  if (broken.length > 0)
    throw new Error(`no picture at ${broken.map((img) => img.src).join(', ')}`);

  board.camera = { x: 0, y: 0, zoom: 1 };
  applyCamera(board);
  const drawn = [
    ...board.world.querySelectorAll('*'),
    ...board.lines.ink.querySelectorAll('*'),
  ]
    .map((node) => node.getBoundingClientRect())
    .filter(({ width, height }) => width > 0 || height > 0);
  const bounds = union(drawn) ?? { x: 0, y: 0, width: 0, height: 0 };
  const sheet = sheetFor(bounds);
  board.camera = {
    x: SHEET_MARGIN - bounds.x * sheet.zoom,
    y: SHEET_MARGIN - bounds.y * sheet.zoom,
    ...pick(sheet, 'zoom'),
  };
  applyCamera(board);

  const pictures = [
    ...board.world.querySelectorAll<HTMLImageElement>('.image img'),
  ];
  const context = required(
    document
      .createElement('canvas')
      .getContext('2d', { willReadFrequently: true }),
    'a 2D canvas',
  );
  for (const img of pictures) showAsJpeg(img, context);
  await Promise.all(pictures.map(async (img) => img.decode()));
  Object.assign(document.body.dataset, { sheet: JSON.stringify(sheet) });
}
