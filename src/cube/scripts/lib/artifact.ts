/** What every page of the beings built to be published as an Artifact is put together with. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Where a page has its code go, and its styles. */
const PAGE_SLOTS = {
  scripts: '<!-- scripts -->',
  styles: '<!-- styles -->',
} as const;

/** The settings the game is built with, for a page that has no server to call. */
export const SERVERLESS = {
  'process.env.NEXT_PUBLIC_CUBE_BACKEND': 'undefined',
  'process.env.NEXT_PUBLIC_CUBE_SLANTS': JSON.stringify(
    process.env.NEXT_PUBLIC_CUBE_SLANTS ?? 'on',
  ),
  'process.env.NEXT_PUBLIC_CUBE_TUNNEL_SLANTS': JSON.stringify(
    process.env.NEXT_PUBLIC_CUBE_TUNNEL_SLANTS ?? 'on',
  ),
  'process.env.NEXT_PUBLIC_CUBE_STATION_ARCHES': JSON.stringify(
    process.env.NEXT_PUBLIC_CUBE_STATION_ARCHES ?? 'on',
  ),
} as const;

/** `page` holding `text` in place of `slot`. */
function filled(page: string, slot: string, text: string): string {
  const [before, after, ...more] = page.split(slot);
  if (before === undefined || after === undefined || more.length > 0) {
    throw new Error(`index.html has to hold ${slot} once`);
  }
  return `${before}${text}${after}`;
}

/** Writes `out`/index.html: the one in `sources`, holding `scripts` and `styles` where it says. */
export async function written(
  sources: string,
  scripts: string,
  styles: string,
  out: string,
): Promise<void> {
  const template = await readFile(path.join(sources, 'index.html'), 'utf8');
  const styled = filled(
    template,
    PAGE_SLOTS.styles,
    `<style>\n${styles}</style>`,
  );
  const html = filled(styled, PAGE_SLOTS.scripts, scripts);
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, 'index.html'), html);
  process.stdout.write(
    `wrote ${out}: index.html (${Math.round(html.length / 1024)} KB)\n`,
  );
}
