import fs from 'node:fs';
import { z } from 'zod';

import type { Browser } from './chromium-process';

// test-reads: none -- a report outside the repository

const infoSchema = z.object({
  gpu: z.object({
    auxAttributes: z.object({ glRenderer: z.string() }),
  }),
});

/** Whether a renderer by this name draws on the processor rather than on a card. */
export const isSoftware = (renderer: string): boolean =>
  /swiftshader|llvmpipe|softpipe|basic render/i.test(renderer);

/**
 * Says on stderr what draws in `browser`, by the name it gives itself, so that
 * a software timing is never read as a card's. Where `RENDERER_REPORT` names a
 * file, it is told there too.
 */
export async function drawnBy(
  browser: Browser,
  isRented: boolean,
): Promise<void> {
  const {
    gpu: {
      auxAttributes: { glRenderer: renderer },
    },
  } = infoSchema.parse(await browser.send('SystemInfo.getInfo'));
  const where = isRented ? 'rented card' : 'this machine';
  const what = isSoftware(renderer) ? 'software' : 'a real card';
  process.stderr.write(`renderer: ${renderer} (${what}, ${where})\n`);
  const report = process.env['RENDERER_REPORT'] ?? '';
  if (report !== '')
    fs.writeFileSync(report, JSON.stringify({ renderer, isRented }));
}
