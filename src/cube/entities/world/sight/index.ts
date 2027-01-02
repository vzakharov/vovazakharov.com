/**
 * What an eye sees from where it is: the rooms in sight through open walls, and
 * the floors above and below them. What stands in its way is `wall`'s.
 */

export { pastWall, sightBeyond } from './model/past-portal';
export {
  furnishedRooms,
  seenFrom,
  type Sight,
  sight,
  slabRooms,
  type View,
  withBelow,
} from './model/sight';
