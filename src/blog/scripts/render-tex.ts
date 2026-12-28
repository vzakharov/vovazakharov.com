#!/usr/bin/env tsx

/**
 * Makes what a site serves of every paper under `research/`: its PDF, its text
 * as the one `.tex` its page is compiled from, and each of its plots as an
 * image per colour scheme.
 *
 *   pnpm content:tex vova            # render what changed, prune what is gone
 *   pnpm content:tex vova --check    # report staleness, write nothing
 *
 * Run by hand when a paper changes, and commit what it writes, so that no runner
 * needs a TeX installation. Here it takes `latexmk`, `pdflatex` with pgfplots
 * and natbib, and Poppler's `pdftocairo`.
 */

/* eslint-disable no-console -- stdout is this script's interface: progress and
   the TeX log of a paper that does not compile. The rule stays `error` in the
   app, where a stray log ships to a user. */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { contentHash } from '@/kernel/shared/lib/content-hash';

import {
  collectionDir,
  COLLECTIONS,
  collectionsForSite,
  COLOR_SCHEMES,
  type ColorScheme,
  plotRender,
  RESEARCH_DIR,
  researchUrl,
} from '@/blog/shared/content/index.node-safe';

import {
  DATA_DIR,
  inlinePaper,
  PAPER_FILE,
  PLOT_STYLE,
  plotNames,
  plotSource,
  PREAMBLE,
  servedPaper,
  setsShot,
  SHOTS_DIR,
} from '@/blog/scripts/lib/paper-files';
import {
  type Renderable,
  runRenderJob,
} from '@/kernel/scripts/lib/render-manifest';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { filesUnder, RENDERED_SITE } from '@/kernel/scripts/lib/site-tree';

/**
 * A file of a paper's. One that is not there fails the TeX run before anything
 * is written, so here it is read as empty.
 */
const readOrNothing = (file: string): string =>
  fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';

/** What a paper is typeset from; its scripts sit beside it and shape nothing directly. */
const SOURCE_EXTENSIONS = new Set(['.tex', '.bib', '.dat', '.png']);

const RESEARCH = path.join(REPO_ROOT, RESEARCH_DIR);

/** A render, and the command that makes it once it is stale. */
type TexRender = Renderable & {
  /** Renders of one `job` come out of one run of it. */
  job: string;
  run: () => void;
};

/**
 * How many of the page's pixels a point of paper takes: prose is 16px there and
 * 11pt in a paper, and a drawing's lettering keeps its proportion to it.
 */
const PIXELS_PER_POINT = 16 / 11;

/** Poppler's SVG at the page's size, on one line. */
function pageSvg(svg: string): string {
  const root = svg
    // Its lettering is outlines, so no space between tags is text.
    .replaceAll(/>\s+</g, '><')
    .trim();

  return `${root.replace(
    /width="([\d.]+)" height="([\d.]+)"/,
    (_, ...sides: string[]) => {
      const [width, height] = sides.map((side) =>
        Math.round(Number(side) * PIXELS_PER_POINT),
      );

      return `width="${width}" height="${height}"`;
    },
  )}\n`;
}

/** One drawing on a page cut to it, in the colours of `scheme`. */
function plotDocument(name: string, scheme: ColorScheme): string {
  const input = (file: string) =>
    String.raw`\input{${file.replace(/\.tex$/, '')}}`;

  return [
    ...(scheme === 'dark' ? [String.raw`\def\darkscheme{}`] : []),
    String.raw`\documentclass[11pt,border=2pt]{standalone}`,
    String.raw`\usepackage[T1]{fontenc}`,
    String.raw`\usepackage{lmodern}`,
    input(PLOT_STYLE),
    String.raw`\begin{document}`,
    input(plotSource(name)),
    String.raw`\end{document}`,
    '',
  ].join('\n');
}

/**
 * Compiles `document` in a directory of its own, run from the paper's folder,
 * where every path in it starts. Returns the path of the output, less its
 * extension.
 */
function typeset(dir: string, document: string): string {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'tex-'));
  const stem = path.join(out, path.basename(document, '.tex'));

  try {
    execFileSync(
      'latexmk',
      [
        '-pdf',
        '-interaction=nonstopmode',
        '-halt-on-error',
        `-outdir=${out}`,
        document,
      ],
      {
        cwd: dir,
        stdio: 'pipe',
        // A plot's wrapper sits outside the folder it draws from.
        env: { ...process.env, TEXINPUTS: `${dir}:`, BIBINPUTS: `${dir}:` },
      },
    );
  } catch (error) {
    if (fs.existsSync(`${stem}.log`)) {
      console.log(fs.readFileSync(`${stem}.log`, 'latin1').slice(-3000));
    }

    throw error;
  }

  return stem;
}

function hashOf(dir: string, files: string[], ...rest: string[]): string {
  const contents = files
    .toSorted()
    .map(
      (file) =>
        `${path.relative(dir, file)}\n${fs.readFileSync(file, path.extname(file) === '.png' ? 'base64' : 'utf8')}`,
    );

  return contentHash([...contents, ...rest].join('\n'));
}

/** `slug`'s renders into `served`, the collection's directory under `public/`. */
function paperRenders(served: string, slug: string): TexRender[] {
  const dir = path.join(RESEARCH, slug);
  const at = (relativePath: string) => path.join(dir, relativePath);
  const isSource = (file: string) => SOURCE_EXTENSIONS.has(path.extname(file));
  const sourcesUnder = (name: string) =>
    fs.existsSync(at(name))
      ? filesUnder(at(name)).filter((file) => isSource(file))
      : [];
  // Named outright, since a walk of the tree passes over generated files.
  const data = sourcesUnder(DATA_DIR);
  const shots = sourcesUnder(SHOTS_DIR);
  const text = paperText(at);
  const paper = {
    job: slug,
    sourceHash: hashOf(
      dir,
      [
        ...filesUnder(dir).filter((file) => isSource(file)),
        ...data,
        at(PREAMBLE),
        at(PLOT_STYLE),
      ],
      servedPaper(text, researchUrl(slug)),
    ),
    run: () => {
      const stem = typeset(dir, PAPER_FILE);
      const references = fs.readFileSync(`${stem}.bbl`, 'utf8');

      fs.mkdirSync(served, { recursive: true });
      fs.copyFileSync(`${stem}.pdf`, path.join(served, `${slug}.pdf`));
      fs.writeFileSync(
        path.join(served, `${slug}.tex`),
        servedPaper(paperText(at, references), researchUrl(slug)),
      );
    },
  };
  const plots = plotNames(text).flatMap((name) => {
    const source = readOrNothing(at(plotSource(name)));

    return COLOR_SCHEMES.map((scheme) => {
      const outputPath = path.join(served, plotRender(slug, name, scheme));
      const document = plotDocument(name, scheme);

      return {
        job: outputPath,
        outputPath,
        sourceHash: hashOf(
          dir,
          [
            at(plotSource(name)),
            at(PLOT_STYLE),
            ...data.filter((file) => path.extname(file) === '.dat'),
            ...shots.filter(
              (file) =>
                file.endsWith(`.${scheme}.png`) && setsShot(source, file),
            ),
          ],
          document,
          String(PIXELS_PER_POINT),
        ),
        run: () => {
          const wrapper = path.join(
            fs.mkdtempSync(path.join(os.tmpdir(), 'plot-')),
            `${name}.tex`,
          );

          fs.writeFileSync(wrapper, document);

          const svg = execFileSync(
            'pdftocairo',
            ['-svg', `${typeset(dir, wrapper)}.pdf`, '-'],
            { encoding: 'utf8' },
          );

          fs.mkdirSync(path.dirname(outputPath), { recursive: true });
          fs.writeFileSync(outputPath, pageSvg(svg));
        },
      };
    });
  });

  return [
    ...['pdf', 'tex'].map((extension) => ({
      ...paper,
      outputPath: path.join(served, `${slug}.${extension}`),
    })),
    ...plots,
  ];
}

/** The paper as one text. */
function paperText(at: (relativePath: string) => string, references = '') {
  const read = (name: string) => readOrNothing(at(name));

  return inlinePaper(read(PAPER_FILE), { references, read });
}

const slugs = fs
  .readdirSync(RESEARCH)
  .filter((slug) => fs.existsSync(path.join(RESEARCH, slug, PAPER_FILE)));

const dirs = collectionsForSite(RENDERED_SITE)
  .filter((id) => COLLECTIONS[id].authoredIn === 'tex')
  .map((id) => collectionDir(id));

await runRenderJob<TexRender>(
  {
    label: 'TeX render',
    manifestName: 'tex-renders.json',
    manifestDirs: dirs,
    isOutput: (name) => /\.(?:pdf|tex|(?:light|dark)\.svg)$/.test(name),
    entries: dirs.flatMap((dir) =>
      slugs.flatMap((slug) => paperRenders(dir, slug)),
    ),
    render: (stale) => {
      const jobs = new Map(stale.map(({ job, run }) => [job, run]));

      for (const [job, run] of jobs) {
        run();
        console.log(`  rendered ${path.basename(job)}`);
      }
    },
  },
  process.argv.includes('--check'),
);
