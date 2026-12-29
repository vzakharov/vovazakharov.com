import path from 'node:path';
import { z } from 'zod';

import type { DrawnThere } from '@/cube/pages/cube/index.node-safe';

import type { Picture } from './sheet-pictures';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { dataUrlBytes, drawInPage } from '@/scene/scripts/lib/drawn-page';

/** The page's entry: the pictures of `sheets`, left for the script to take. */
const painting = (
  sheets: readonly DrawnThere[],
  as: Picture,
): string => `import { sheetPictures } from '@/cube/scripts/lib/sheet-pictures';
Object.assign(globalThis, { drawn: sheetPictures(${JSON.stringify(sheets)}, ${JSON.stringify(as)}) });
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
