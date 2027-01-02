// How this repo is entered, beyond what knip's plugins read off their own configs
// and `package.json` scripts. A false "unused file" is an entry missing here, and
// is fixed here — never by exempting the file.

import type { KnipConfig } from 'knip';

export default {
  entry: [
    // Reached through `scripts/in-site.sh` or a hook rather than a script knip can
    // parse, so no plugin finds them.
    'scripts/*.ts',
    'src/*/scripts/*.ts',
    // Handed to `wrangler dev` by path, by `rehearsal-rig.ts` beside it.
    'src/cube-backend/scripts/lib/rehearsal-worker.ts',
    // Handed to esbuild by path, by the `build-*-artifact.ts` above them.
    'src/cube-backend/scripts/finder/{page,worker}.ts',
    'src/{cube,hide-and-seek}/scripts/artifact/page.tsx',
    'src/cube/scripts/lib/opaque-worker.ts',
    // Steiger has no knip plugin.
    'steiger.config.mjs',
    // Each Worker's `main`, named in its `wrangler.jsonc`.
    'backends/*/index.ts',
    // Named by string in `sites/site-next-config.ts`, as `createNextIntlPlugin` wants.
    'src/kernel/shared/i18n/request.ts',
    // `src/board/scripts/board.ts` bundles the page from an entry it writes
    // inline and compiles the stylesheet by path.
    'src/board/pages/board/index.ts',
    'src/board/app/styles/board.scss',
    // `src/clip/scripts/bundle-clip.ts` bundles the clip's player the same way,
    // and `draw-cover.ts` the single's cover.
    'src/clip/pages/horowo-clip/index.node-safe.ts',
    'src/clip/widgets/meadow-party/index.ts',
    // `src/cube/scripts/lib/painted.ts` does so with pictures of pinned drawings.
    'src/cube/scripts/lib/sheet-pictures.ts',
    // `src/tsim-demo/scripts/shoot-tsim.ts` does so with the paper's pictures.
    'src/tsim-demo/scripts/lib/stills.ts',
    // `build-tsim-artifact.ts` bundles it in place of `next/font/google`, by path.
    'src/tsim-demo/scripts/lib/google-fonts.ts',
    // Standalone browser entries bundled for the Island flight Worker.
    'src/island/app/flight/{host,guest}.ts',
    // A branch's one-off scripts, run by hand and swept by `/finalize`.
    'docs/remove-before-merging/**/*.ts',
    // Run by `scripts/vet-test.sh`, which hands node the files rather than a
    // glob a `package.json` script spells.
    '**/*.test.ts',
  ],
  // The plugin looks for `app/` and `next.config.*` at the root; each site under
  // `sites/` holds its own one level down. The file names are the App Router's
  // conventions, as the plugin's own defaults list them.
  next: {
    config: ['sites/*/next.config.ts'],
    entry: [
      'sites/*/app/**/{layout,page,template,default,loading,error,global-error,not-found,global-not-found,forbidden,unauthorized,route}.{ts,tsx}',
      'sites/*/app/**/{sitemap,robots,manifest,icon,apple-icon,opengraph-image,twitter-image}.{ts,tsx}',
    ],
  },
  // SCSS is in: knip follows `@use` and `@forward`, so a stylesheet nothing reaches
  // is reported like any other file.
  project: ['**/*.{ts,tsx,mjs,scss}'],
  // The artifact apps are a project of their own, with their own `package.json`,
  // vendored from vzakharov/muthur and checked there.
  ignore: ['.claude/artifacts/**'],
  // knip expands a `pnpm <script> <args>` spawned from a source file and resolves
  // the script's local binary against that file's directory, ignoring the spawn's
  // `cwd`; pnpm runs it from the repository root, where this one exists.
  // `play-mushrooms.ts` builds through `pnpm build vova`. knip's configuration
  // hints report the entry once nothing needs it.
  ignoreUnresolved: ['scripts/site-task.sh'],
  ignoreDependencies: [
    // Imported only by the declarations `@feature-sliced/steiger-plugin` ships;
    // without it every type they carry reads as `any` (f00deba).
    '@steiger/toolkit',
  ],
  ignoreBinaries: [
    // A system tool `src/music/scripts/lib/song-tagging.ts` decodes with, to
    // prove tagging left the audio alone. No npm package stands in: the ones
    // that ship it download the binary in an install script, which pnpm here
    // does not run.
    'ffmpeg',
    // `src/blog/scripts/render-tex.ts` typesets with a TeX distribution and
    // Poppler, on the machine of whoever changed a paper, and `shoot-tsim.ts`
    // borrows the distribution's font.
    'latexmk',
    'kpsewhich',
    'pdftocairo',
  ],
} satisfies KnipConfig;
