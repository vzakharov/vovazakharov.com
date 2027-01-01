/**
 * A board's pictures read off the disk while the site builds: their sizes for
 * the page, and the files it serves, each picture shrunk to every width.
 */

export { fileRoute, type ServedFile } from './api/file-route.ts';
export { pictureSizes } from './api/picture-sizes.ts';
