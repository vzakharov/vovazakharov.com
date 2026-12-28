/**
 * A machine's instruments and drums: how a note begins, holds and dies on its
 * sound board, frame by frame. Which notes are played is `score`'s; the waves
 * and the channels are `board`'s.
 */

export { type Hit, kitOf } from './model/drums';
export {
  type Asked,
  instrumentOf,
  type Loud,
  played,
  type Voicing,
} from './model/instrument';
