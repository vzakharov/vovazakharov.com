/**
 * Bundles the clip's player into one self-contained page: `index.html` with the
 * player inline, and beside it the song as `horowo.mp3` and the ident's still
 * as `ident.jpg`, which the page loads by those relative names. Click or Space
 * plays, the strip at the foot seeks, and `?t=<seconds>` holds a still, as on
 * the site.
 *
 *   pnpm bundle:clip                     # into tmp/clip/artifact/
 *   pnpm bundle:clip --out tmp/clip/v2   # elsewhere
 *   pnpm bundle:clip --story             # the story's vertical cut, into tmp/clip/story-artifact/
 *
 * An artifact host frames the page without its address, so `--story` fixes
 * the cut in the bundle rather than reading `?story` off the URL.
 */

import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { PUBLIC_DIR } from '@/kernel/shared/config/index.node-safe';

import { STORY_QUERY } from '@/clip/shared/film';
import { INK_PALETTE } from '@/clip/shared/ink';
import { IDENT_STILL } from '@/clip/pages/horowo-clip/index.node-safe';

import { CLIP_TMP, songFile } from './lib/song-file';

import { flag, given } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { bundleEntry, inline } from '@/scene/scripts/lib/bundle';

const STORY = given('story');
const OUT = path.resolve(
  REPO_ROOT,
  flag('out') ?? path.join(CLIP_TMP, STORY ? 'story-artifact' : 'artifact'),
);
const SONG = 'horowo.mp3';
/** The ident's still as the bundle names it, beside the page. */
const IDENT = path.basename(IDENT_STILL);

/** The page's entry, bundled from `src/` so the `@/` alias resolves. */
const MOUNTED = [SONG, IDENT, ...(STORY ? [`?${STORY_QUERY}`] : [])]
  .map((arg) => JSON.stringify(arg))
  .join(', ');
const ENTRY = `import { mountStandalone } from '@/clip/pages/horowo-clip/index.node-safe';\nmountStandalone(${MOUNTED});\n`;

/** The page's whole stylesheet: the canvas over the viewport, as the site's stage module sets it. */
const STYLE = `html,body{margin:0;height:100%;overflow:hidden;background:${INK_PALETTE.ink}}canvas{position:fixed;inset:0;display:block;width:100%;height:100dvh;cursor:pointer;touch-action:none;user-select:none}`;

const page = (script: string): string =>
  `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Хорошо!</title>
<style>${STYLE}</style>
</head>
<body>
<script>${inline(script)}</script>
</body>
</html>
`;

const [script, song] = await Promise.all([bundleEntry(ENTRY), songFile()]);
await mkdir(OUT, { recursive: true });
await Promise.all([
  writeFile(path.join(OUT, 'index.html'), page(script), 'utf8'),
  copyFile(song, path.join(OUT, SONG)),
  copyFile(path.join(PUBLIC_DIR, IDENT_STILL), path.join(OUT, IDENT)),
]);
process.stdout.write(`${path.relative(REPO_ROOT, OUT)}\n`);
