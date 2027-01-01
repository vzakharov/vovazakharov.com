import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { findScreenshotChromium } from '@/kernel/scripts/lib/chromium';

/** The page fitted to every item, with no toolbar (`#snapshot`), at 2× for a crisp case-study image. */
export function snapshot(out: string, png: string): void {
  const url = pathToFileURL(path.resolve(out, 'local.html'));
  url.hash = 'snapshot';
  execFileSync(findScreenshotChromium(), [
    '--headless',
    '--no-sandbox',
    '--hide-scrollbars',
    '--force-device-scale-factor=2',
    '--window-size=1600,1000',
    '--virtual-time-budget=10000',
    `--screenshot=${png}`,
    url.href,
  ]);
  process.stdout.write(`wrote ${png}\n`);
}
