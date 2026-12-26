/**
 * What an exported page is drawn from, as one hash: the page's own HTML, and
 * every file it loads — its stylesheets, the fonts and images those name, and
 * the images it shows itself. It is read off the export rather than off a list
 * of source files, so nothing that shapes the page can be missing from it.
 *
 * **Scripts are left out**, since Next names chunks in them that change with
 * code this page never draws. That is safe while no script draws anything a
 * print shows, which `print-origin.ts` relies on too.
 *
 * A moved hash can still print the same page: Google Fonts now and then packs
 * a face differently for one build, and that build reprints every page set in it.
 */

import type { Element } from 'hast';
import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import fs from 'node:fs';
import path from 'node:path';
import { CONTINUE, SKIP, visit } from 'unist-util-visit';

import { contentHash } from '@/kernel/shared/lib/content-hash';

import { exportedFile } from '@/kernel/scripts/lib/print-origin';

/** Stands in for the export's host, which no address in the hash carries. */
const EXPORT_ORIGIN = 'http://export.invalid';

/** `url(…)` in its three spellings, and an `@import` that skips it. */
const CSS_REFERENCE =
  /url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s"')]+))\s*\)|@import\s+(?:"([^"]*)"|'([^']*)')/g;

function cssReferences(css: string): string[] {
  return [...css.matchAll(CSS_REFERENCE)].flatMap(([, ...spellings]) =>
    spellings.filter(Boolean),
  );
}

/** Whether the browser draws nothing from an element: a script, or `<head>`'s notes to other readers. */
function isUndrawn({ tagName, properties }: Element): boolean {
  if (tagName === 'link') {
    return ![properties.rel].flat().includes('stylesheet');
  }

  return tagName === 'script' || tagName === 'meta';
}

/** Every address an element loads. An `<a>`'s `href` is where a click goes, so it is not one. */
function elementReferences({ tagName, properties }: Element): string[] {
  const { src, srcSet, poster, data, href, xLinkHref } = properties;
  const loaded =
    tagName === 'a' ? [] : [src, poster, data, href, xLinkHref].flat();
  const candidates = (srcSet ?? '')
    .split(',')
    .map((candidate) => candidate.trim().split(/\s+/)[0]);
  // `style`, and the SVG attributes that take a `url(…)`: a mask, a fill.
  const styled = Object.values(properties).flatMap((value) =>
    typeof value === 'string' ? cssReferences(value) : [],
  );

  return [...loaded, ...candidates, ...styled].filter(
    (reference) => typeof reference === 'string',
  );
}

/**
 * The export's own paths among `references`, as the page or stylesheet at
 * `base` spells them. An address on another host is dropped, because a print
 * reaches none, and so is a `#fragment`, which names a part of the page itself.
 */
function exportPaths(references: string[], base: string): string[] {
  return references
    .filter((reference) => reference !== '' && !reference.startsWith('#'))
    .map((reference) => URL.parse(reference, `${EXPORT_ORIGIN}${base}`))
    .filter((url) => url?.origin === EXPORT_ORIGIN)
    .map((url) => url?.pathname ?? '');
}

/**
 * Adds to `loaded` the hash of the file at each path, following a stylesheet to
 * whatever it names. A path nothing answers is recorded as missing, so the hash
 * moves once a file is there.
 */
function load(
  paths: string[],
  exportDir: string,
  loaded: Map<string, string>,
): void {
  for (const pathname of paths) {
    if (loaded.has(pathname)) continue;

    const file = exportedFile(exportDir, pathname);

    if (file === undefined) {
      loaded.set(pathname, 'missing');
      continue;
    }

    loaded.set(pathname, contentHash(fs.readFileSync(file, 'base64')));

    if (path.extname(file) === '.css') {
      const css = fs.readFileSync(file, 'utf8');

      load(exportPaths(cssReferences(css), pathname), exportDir, loaded);
    }
  }
}

/** Throws where the export holds no page at `route`, which would print as the host's 404. */
export function pageHash(exportDir: string, route: string): string {
  const page = exportedFile(exportDir, route);

  if (page === undefined) {
    throw new Error(`The export at ${exportDir} holds no page at ${route}.`);
  }

  const tree = fromHtml(fs.readFileSync(page, 'utf8'));
  const references: string[] = [];

  visit(tree, 'element', (element, index, parent) => {
    if (parent !== undefined && index !== undefined && isUndrawn(element)) {
      parent.children.splice(index, 1);
      return [SKIP, index];
    }

    references.push(...elementReferences(element));

    if (element.tagName === 'style') {
      references.push(
        ...element.children.flatMap((child) =>
          child.type === 'text' ? cssReferences(child.value) : [],
        ),
      );
    }

    return CONTINUE;
  });

  const loaded = new Map<string, string>();

  load(exportPaths(references, route), exportDir, loaded);

  return contentHash(
    [
      toHtml(tree),
      ...[...loaded]
        .map(([pathname, hash]) => `${pathname}:${hash}`)
        .toSorted((a, b) => a.localeCompare(b)),
    ].join('\n'),
  );
}
