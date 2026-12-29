import path from 'node:path';
import { z } from 'zod';

import { JOTTED_ON } from '@/cube/shared/backend-protocol';
import type { DrawnThere } from '@/cube/pages/cube/index.node-safe';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { dataUrlBytes, drawInPage } from '@/scene/scripts/lib/drawn-page';

/** What a picture of a sheet is: its MIME type, and how many pixels it has to a unit of the sheet. */
type Picture = { type: 'image/png' | 'image/webp'; pixels: number };

/** The page's entry: each of `sheets` painted, their pictures left for the script to take. */
const painting = (
  sheets: readonly DrawnThere[],
  { type, pixels }: Picture,
): string => `import { drawInk, drawSheet } from '@/cube/pages/cube/index.node-safe';
const pictures = ${JSON.stringify(sheets)}.map(({ restroom, drawing }) => {
  const canvas = document.createElement('canvas');
  canvas.width = ${String(JOTTED_ON.wide * pixels)};
  canvas.height = ${String(JOTTED_ON.tall * pixels)};
  const context = canvas.getContext('2d');
  drawSheet(context, canvas, restroom);
  drawInk(context, drawing, canvas);
  return canvas.toDataURL('${type}');
});
Object.assign(globalThis, { drawn: pictures });
`;

/** Each of `sheets` with the bytes of a picture of it as the wall has it, but for the pin. */
export async function painted<Hung extends DrawnThere>(
  sheets: readonly Hung[],
  as: Picture,
): Promise<Array<Hung & { picture: Buffer }>> {
  if (sheets.length === 0) return [];
  const pictures = await drawInPage(
    painting(sheets, as),
    path.join(REPO_ROOT, 'tmp/cube/painting-page'),
    z.array(z.string()),
    // Of the game's page only its pens are run, and none of its workers.
    {
      define: { 'process.env': '{}' },
      logOverride: { 'empty-import-meta': 'silent' },
    },
  );
  return sheets.map((sheet, nth) => {
    const url = pictures[nth];
    if (url === undefined) throw new Error(`No picture of ${sheet.restroom}`);
    return { ...sheet, picture: dataUrlBytes(url) };
  });
}
