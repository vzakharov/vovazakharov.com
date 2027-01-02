/**
 * Where a line's two trains are at any moment: told from its run and the shared
 * clock, and from nothing that came before.
 */

export {
  type Beside,
  besideAt,
  type ByEnd,
  doorsOpen,
  END_STAY,
  type Headed,
  type Side,
  type SideDice,
  type Timetable,
  timetableOf,
  type TrainAt,
  type Trains,
  trainsAt,
  type WithSideDice,
} from './model/timetable';
