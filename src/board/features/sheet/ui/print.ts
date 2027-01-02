/**
 * The page laid out for a PDF (`#print`): the whole board on one sheet, whose
 * size the body carries as `data-sheet` for `board pdf` to print at. The
 * query says how much of its pictures to keep.
 */
// A namespace import, unlike `import { z }`, lets a bundler leave zod's locales
// out of the page, about 340 KB of them.
import * as z from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import type { Zoomed } from '@/scene/shared/lib/plane';

import { union } from '@/board/shared/lib/camera';

import { SHEET_MARGIN, sheetFor } from '../lib/sheet.ts';

const detailSchema = z.object({
  /** The most picture pixels kept per pixel of the board; all of them by default. */
  density: z.coerce.number().positive().default(Infinity),
  /** JPEG quality, from 1 to 100. */
  quality: z.coerce.number().min(1).max(100).default(80),
});
type Detail = z.infer<typeof detailSchema>;

function hasAlpha(context: CanvasRenderingContext2D): boolean {
  const { width, height } = context.canvas;
  const { data } = context.getImageData(0, 0, width, height);
  for (let at = 3; at < data.length; at += 4) if (data[at] !== 255) return true;
  return false;
}

/** The pictures, the icons being drawings a JPEG would blur. */
const PICTURE = 'img:not([src$=".svg"])';

/**
 * `img` shown from a JPEG, the one format Chromium puts into a PDF as it is:
 * any other is stored there close to uncompressed.
 */
function showAsJpeg(
  img: HTMLImageElement,
  context: CanvasRenderingContext2D,
  { density, quality }: Detail,
): void {
  const { canvas } = context;
  const kept = Math.min(1, (img.clientWidth * density) / img.naturalWidth);
  canvas.width = Math.round(img.naturalWidth * kept);
  canvas.height = Math.round(img.naturalHeight * kept);
  context.imageSmoothingQuality = 'high';
  context.drawImage(img, 0, 0, canvas.width, canvas.height);
  if (!hasAlpha(context))
    img.src = canvas.toDataURL('image/jpeg', quality / 100);
}

/**
 * Lays the drawn board out on its sheet, everything its `layers` paint
 * included: tilted corners, tape, lines. `look` puts the board's camera where
 * it is told.
 */
export async function layOutSheet(
  layers: readonly ParentNode[],
  look: (camera: Zoomed) => void,
): Promise<void> {
  const broken = [...document.images].filter((img) => img.naturalWidth === 0);
  if (broken.length > 0)
    throw new Error(`no picture at ${broken.map((img) => img.src).join(', ')}`);

  look({ x: 0, y: 0, zoom: 1 });
  const drawn = layers
    .flatMap((layer) => [...layer.querySelectorAll('*')])
    .map((node) => node.getBoundingClientRect())
    .filter(({ width, height }) => width > 0 || height > 0);
  const bounds = union(drawn) ?? { x: 0, y: 0, width: 0, height: 0 };
  const sheet = sheetFor(bounds);
  look({
    x: SHEET_MARGIN - bounds.x * sheet.zoom,
    y: SHEET_MARGIN - bounds.y * sheet.zoom,
    ...pick(sheet, 'zoom'),
  });

  const pictures = layers.flatMap((layer) => [
    ...layer.querySelectorAll<HTMLImageElement>(PICTURE),
  ]);
  const context = document
    .createElement('canvas')
    .getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error('no 2D canvas to shrink pictures on');
  const detail = detailSchema.parse(
    Object.fromEntries(new URLSearchParams(location.search)),
  );
  for (const img of pictures) showAsJpeg(img, context, detail);
  await Promise.all(pictures.map(async (img) => img.decode()));
  Object.assign(document.body.dataset, { sheet: JSON.stringify(sheet) });
}
