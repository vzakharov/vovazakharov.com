/**
 * The meadow kept in the browser from one visit to the next: the store, the
 * meadow the page's address names, opened again or begun, and the changes
 * written as the child plays. Where nothing can be stored, the game plays on
 * unkept. What a record holds is `record`'s.
 */

export { openStore } from './api/meadow-store';
export { type Opening, openKept } from './api/open-kept';
export {
  type Binding,
  type MeadowKeeping,
  meadowKeeping,
} from './ui/meadow-keeping';
export { meadowOpening } from './ui/meadow-opening';
