import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';

import { poll } from '@/kernel/scripts/lib/poll';
import { launch, openTab, type Tab, visit } from '@/scene/scripts/lib/cdp';
import { watchPageErrors } from '@/scene/scripts/lib/page-errors';

/** `data-sheet`, as the page's `layOutSheet` leaves it. */
const sheetSchema = z.object({
  width: z.number(),
  height: z.number(),
  zoom: z.number(),
});

const PX_PER_INCH = 96;
const POINTS_PER_PX = 72 / PX_PER_INCH;
const LAYOUT_LIMIT_MS = 120_000;
const POLL_MS = 250;

/** The sheet the page settled on; any error on the page rejects, a font or a picture that did not load included. */
async function sheetOf(
  tab: Tab,
  errors: readonly string[],
): Promise<z.infer<typeof sheetSchema>> {
  const said = await poll(
    async () => {
      const sheet = await tab.evaluate(
        'document.body?.dataset.sheet ?? null',
        z.string().nullable(),
      );
      if (errors.length > 0)
        throw new Error(`the board did not load whole:\n${errors.join('\n')}`);
      return sheet;
    },
    {
      timeoutMs: LAYOUT_LIMIT_MS,
      everyMs: POLL_MS,
      missing: `the board was not laid out within ${LAYOUT_LIMIT_MS / 1000} s`,
    },
  );
  return sheetSchema.parse(JSON.parse(said));
}

/** What the page's `detailSchema` reads: how much of the pictures a PDF keeps, all of it where unsaid. */
export type Detail = { density?: string; quality?: string };

/** The detail of a PDF to look at on a phone: a picture is sharp at the board's own size and softens past it. */
export const LIGHT: Detail = { density: '1.5', quality: '60' };

/** Prints the board built in `out` to one page at `pdf`; resolves to its size, and its scale where reduced, in words. */
export async function printPdf(
  out: string,
  pdf: string,
  detail: Detail,
): Promise<string> {
  const url = pathToFileURL(path.join(out, 'local.html'));
  url.search = new URLSearchParams(detail).toString();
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
    const { width, height, zoom } = await sheetOf(tab, errors);
    const { data } = z.object({ data: z.string() }).parse(
      await tab.send('Page.printToPDF', {
        printBackground: true,
        // A megabyte of structure for a screen reader, which a pannable sheet has little use for.
        generateTaggedPDF: false,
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
