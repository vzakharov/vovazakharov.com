/**
 * The rooms an eye sees, built for it to be drawn: what stands in them, and
 * from instant to instant what moves and sounds there. The rooms as planted are
 * `world`'s, their furniture `decor`'s; `mesh` packs what comes out.
 */

export { bodiesDrawn, type InView } from './ui/bodies-drawn';
export {
  build,
  type Building,
  type Known,
  type Mesh,
  type Meshed,
  NOTHING_KNOWN,
  type RoomsInView,
  type Selling,
  type WithSigns,
} from './ui/cube-mesh';
export { type Heard, turningIn } from './ui/going-on';
export {
  floorsFor,
  type Performed,
  performedOn,
  type Played,
} from './ui/performed';
