/**
 * A meadow as it is kept: brought to rest before it is written, checked against
 * its format when it is read, and the meadow it opens as again. A record of
 * another version is not read. Where and when one is written is `keeping`'s.
 */

export { reopened, settled } from './model/keeping';
export { type Kept, KEPT_VERSION, readKept } from './model/kept-record';
