/**
 * No `import 'server-only'`: the render scripts draw one file per scheme
 * outside any bundler, and the pipeline sets the pair on the page.
 */

import type { Element } from 'hast';

/** One render per scheme; the page shows whichever the theme calls for. */
export const COLOR_SCHEMES = ['light', 'dark'] as const;

export type ColorScheme = (typeof COLOR_SCHEMES)[number];

/** The class `prose-figures.scss` picks one of a pair of drawings by. */
export const DIAGRAM_CLASS = 'content-diagram';

/** A drawing's pair of renders, both in the markup, so the choice needs no JavaScript. */
export function schemeImages(
  src: (scheme: ColorScheme) => string,
  alt: string,
): Element[] {
  return COLOR_SCHEMES.map((scheme) => ({
    type: 'element',
    tagName: 'img',
    properties: {
      src: src(scheme),
      alt,
      className: [`${DIAGRAM_CLASS}-${scheme}`],
      loading: 'lazy',
      decoding: 'async',
    },
    children: [],
  }));
}
