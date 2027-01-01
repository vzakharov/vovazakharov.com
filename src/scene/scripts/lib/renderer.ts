import { z } from 'zod';

import type { Browser } from './chromium-process';

import { reportDrawn } from '@/kernel/scripts/lib/drawn-report';

const infoSchema = z.object({
  gpu: z.object({
    auxAttributes: z.object({ glRenderer: z.string() }),
  }),
});

/** Whether a renderer by this name draws on the processor rather than on a card. */
export const isSoftware = (renderer: string): boolean =>
  /swiftshader|llvmpipe|softpipe|basic render/i.test(renderer);

/** Page source naming a WebGPU adapter out of its `info`, for `isSoftware` to judge. */
export const ADAPTER_NAME =
  "[info.vendor, info.architecture, info.device, info.description].filter(Boolean).join(' ')";

/** The name of what draws in `browser`, for `isSoftware` to judge. */
export async function rendererOf(browser: Browser): Promise<string> {
  const { gpu } = infoSchema.parse(await browser.send('SystemInfo.getInfo'));
  return gpu.auxAttributes.glRenderer;
}

/**
 * Says on stderr, and in the run's report, what draws in `browser`, by the name
 * it gives itself, so that a software timing is never read as a card's.
 */
export async function drawnBy(
  browser: Browser,
  isRented: boolean,
): Promise<void> {
  const renderer = await rendererOf(browser);
  const where = isRented ? 'rented card' : 'this machine';
  const what = isSoftware(renderer) ? 'software' : 'a real card';
  process.stderr.write(`renderer: ${renderer} (${what}, ${where})\n`);
  reportDrawn({ renderer, isRented });
}
