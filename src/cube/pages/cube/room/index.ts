/**
 * The rooms an eye sees, built for it to be drawn: all that stands and hangs in
 * them, then from instant to instant what moves and sounds there, other bodies
 * too. The rooms as planted are `world`'s, their furniture `decor`'s; `mesh`
 * packs what comes out, `painter` draws it.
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
} from './ui/cube-mesh';
export { cctvQuadsIn, type Heard } from './ui/going-on';
export {
  floorsFor,
  type Performed,
  performedOn,
  type Played,
} from './ui/performed';
