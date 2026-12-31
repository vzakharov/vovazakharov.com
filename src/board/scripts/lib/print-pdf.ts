import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';

import { launch, openTab, type Tab, visit } from '@/scene/scripts/lib/cdp';
import { watchPageErrors } from '@/scene/scripts/lib/page-errors';

/** `data-sheet`, as the page's `layOutSheet` leaves it. */
const sheetSchema = z.object({
  width: z.number(),
  height: z.number(),
  zoom: z.number(),
});
type Sheet = z.infer<typeof sheetSchema>;

const PX_PER_INCH = 96;
const POINTS_PER_PX = 72 / PX_PER_INCH;
const LAYOUT_LIMIT_MS = 120_000;
const POLL_MS = 250;

/** The sheet the page settled on; an error it hit first is thrown, a font or a picture it could not load included. */
async function sheetOf(
  tab: Tab,
  errors: readonly string[],
  deadline: number,
): Promise<Sheet> {
  const said = await tab.evaluate(
    'document.body?.dataset.sheet ?? null',
    z.string().nullable(),
  );
  if (errors.length > 0)
    throw new Error(`the board did not load whole:\n${errors.join('\n')}`);
  if (said !== null) return sheetSchema.parse(JSON.parse(said));
  if (Date.now() > deadline)
    throw new Error(
      `the board was not laid out within ${LAYOUT_LIMIT_MS / 1000} s`,
    );
  await sleep(POLL_MS);
  return sheetOf(tab, errors, deadline);
}

/** The built board in `out` as a one-page PDF at `pdf`, its text real text; what to say of it. */
export async function printPdf(out: string, pdf: string): Promise<string> {
  const url = pathToFileURL(path.join(out, 'local.html'));
  url.hash = 'print';
  // The page reads its pictures' pixels, which a `file:` page may not do unasked.
  const browser = await launch(['--allow-file-access-from-files']);
  try {
    const errors: string[] = [];
    const report = (message: string): void => {
      errors.push(message);
    };
    const tab = await openTab(browser, report);
    await watchPageErrors(tab, report);
    await tab.send('Emulation.setEmulatedMedia', { media: 'screen' });
    await visit(tab, url.href);
    const { width, height, zoom } = await sheetOf(
      tab,
      errors,
      Date.now() + LAYOUT_LIMIT_MS,
    );
    const { data } = z.object({ data: z.string() }).parse(
      await tab.send('Page.printToPDF', {
        printBackground: true,
        paperWidth: width / PX_PER_INCH,
        paperHeight: height / PX_PER_INCH,
        marginTop: 0,
        marginBottom: 0,
        marginLeft: 0,
        marginRight: 0,
        pageRanges: '1',
      }),
    );
    const bytes = Buffer.from(data, 'base64');
    await writeFile(pdf, bytes);
    const scaled =
      zoom < 1
        ? `; at its own size it would pass the longest page a PDF reader takes, so it is printed at ${Math.floor(zoom * 100)}%`
        : '';
    return `${(bytes.length / 1e6).toFixed(1)} MB, ${Math.round(width * POINTS_PER_PX)} × ${Math.round(height * POINTS_PER_PX)} points${scaled}`;
  } finally {
    await browser.close();
  }
}
