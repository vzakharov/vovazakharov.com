/**
 * The document every site renders into, bare of any look, and the metadata of a
 * page that states none of its own. The theme and the fonts are added by
 * `shell`'s layout, around this one.
 */

export {
  constructRootMetadata,
  RootLayout,
  rootMetadata,
  UncountedRootLayout,
} from './root-layout';
