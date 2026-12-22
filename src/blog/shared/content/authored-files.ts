import 'server-only';

import fs from 'node:fs';
import path from 'node:path';

import { DEFAULT_LOCALE, type Locale } from '@/kernel/shared/i18n';

import {
  collectionDir,
  type CollectionId,
  COLLECTIONS,
  isTranslated,
} from './collections';
import { inlinePaper, uncommentFrontmatter } from './tex/paper-source';

/** A document's file name with the extension its collection is authored in dropped. */
export function withoutMarkup(
  collection: CollectionId,
  fileName: string,
): string {
  return path.basename(fileName, `.${COLLECTIONS[collection].authoredIn}`);
}

/** The file one locale's reading of a document is in. */
export function documentFileName(
  collection: CollectionId,
  name: string,
  locale?: Locale,
): string {
  const { authoredIn } = COLLECTIONS[collection];

  return isTranslated(collection)
    ? `${name}.${locale ?? DEFAULT_LOCALE}.${authoredIn}`
    : `${name}.${authoredIn}`;
}

export function collectionFile(
  collection: CollectionId,
  fileName: string,
): string {
  return path.join(collectionDir(collection), fileName);
}

/**
 * A document's file as Markdown's own readers take it. A paper is several
 * files, so it is read whole here: everything that compiles it, or keys a cache
 * on its text, then sees an edit to any of them.
 */
export function readSource(collection: CollectionId, fileName: string): string {
  const read = (name: string) =>
    fs.readFileSync(collectionFile(collection, name), { encoding: 'utf8' });

  return COLLECTIONS[collection].authoredIn === 'tex'
    ? inlinePaper(
        uncommentFrontmatter(read(fileName)),
        withoutMarkup(collection, fileName),
        read,
      )
    : read(fileName);
}
