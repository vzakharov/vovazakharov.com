/**
 * Where a line's two trains are at any moment: told from its run and the shared
 * clock, and from nothing that came before.
 */

export {
  type Beside,
  besideAt,
  doorsOpen,
  END_STAY,
  type LineDice,
  type Side,
  type Timetable,
  timetableOf,
  type TrainAt,
  type Trains,
  trainsAt,
} from './model/timetable';
