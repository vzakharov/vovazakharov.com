/**
 * For `scripts/`, which run with no bundler: the graph behind this barrel
 * reaches no CSS, JSX or `server-only`.
 */

export {
  collectionDir,
  type CollectionId,
  COLLECTIONS,
  collectionsForSite,
  documentRoute,
  isDocumentFile,
  isTranslated,
  type Slugged,
} from './collections.ts';
export { COLOR_SCHEMES, type ColorScheme } from './color-schemes.ts';
export { splitLocale, translationOf } from './locale-suffix.ts';
export { MERMAID_DIR, mermaidFileName } from './mermaid-renders.ts';
export {
  bibliographyFile,
  generatedDir,
  inlinePaper,
  plotNames,
  plotRender,
  plotSource,
} from './tex/paper-source.ts';
export { stampFrontmatter } from './translation-stamp.ts';
