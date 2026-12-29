import 'server-only';

import type { Root } from 'hast';
import type { Plugin } from 'unified';

import { namesHost } from '../collections';
import { visitElements } from '../hast-elements';
import { intrinsicDimensions } from '../image-dimensions';

/**
 * Reserves each image's layout space before it loads, and defers the ones below
 * the fold. Never overwrites dimensions the author set by hand. Throws on an
 * image from another host: it loads in a browser, but the PDF print reaches no
 * host but its own, so on paper it would be a broken icon.
 */
function sizeImages(fileName: string) {
  return (tree: Root) => {
    visitElements(tree, 'img', (node) => {
      node.properties.loading ??= 'lazy';
      node.properties.decoding ??= 'async';

      const src = node.properties.src;
      const authored =
        node.properties.width ?? node.properties.height ?? undefined;

      if (typeof src !== 'string') return;

      if (namesHost(src)) {
        throw new Error(
          `${fileName} shows an image from another host: ${src}. It would ` +
            `print as a broken icon in the PDF. Save it under the document's ` +
            `assets/ and point at it there.`,
        );
      }

      if (!src.startsWith('/') || authored !== undefined) return;

      const dimensions = intrinsicDimensions(src);

      if (dimensions) {
        node.properties.width = dimensions.width;
        node.properties.height = dimensions.height;
      }
    });
  };
}

export const rehypeImageDimensions: Plugin<[string], Root> = sizeImages;
