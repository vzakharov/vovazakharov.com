/**
 * The collections as addresses and files: where a document and its translation
 * sit, the route it is served at, and the names its drawings are rendered
 * under. Reading a document and compiling it is `index.ts`'s.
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
export { plotRender, RESEARCH_DIR, researchUrl } from './tex/paper-source.ts';
export { stampFrontmatter } from './translation-stamp.ts';
