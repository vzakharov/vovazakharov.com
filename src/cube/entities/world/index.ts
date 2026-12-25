export {
  type Address,
  decodeAddress,
  encodeAddress,
  type Hatched,
} from './model/address';
export {
<<<<<<< HEAD
=======
  type Altered,
  alteredBy,
  type Held,
  type Purse,
  purseOf,
  UNALTERED,
  type WithAltered,
} from './model/altered';
export { armsHand } from './model/arms-hand';
export {
>>>>>>> origin/main
  arrivedHome,
  arrivedOn,
  lookingOut,
  type WayOut,
  wayOut,
} from './model/arrival';
export { type Shut, shutOf } from './model/chart';
export {
  type Ajar,
  doorFrame,
  doorLeaf,
  DOORWAY_CLEAR,
  DOORWAY_DEEP,
  type Facing,
  fromOtherSide,
  leafLine,
} from './model/door';
export {
  type Doored,
  type Doors,
  doorSides,
  EXIT,
  mazeDoored,
  wallsAround,
  withOpen,
} from './model/doorway';
export { eastKind, type Opened, openingsOf } from './model/doorways';
export { chargeFor, type Find, type Left, pocketed } from './model/find';
export {
  descend,
  DROP,
  type Eastward,
  eyeInFrame,
  offTo,
  type Placed,
  placed,
} from './model/frame';
export { faces, HOLE_SIDE } from './model/geometry';
export { grippingHand, handAxes, type WhichHand } from './model/grip';
export { type Axes, CM, hand, inAxes, padOf, turnedAbout } from './model/hand';
export { HAND_LOOSE, HAND_PINCH, heldBetween } from './model/hand-shape';
export { firstPortal, hintFacets, hintsSeen } from './model/hint';
export {
  floorsOf,
  fromHole,
  holeMiddle,
  type HoleOf,
  holeQuarter,
  holesOf,
  type InQuarter,
  type Quarter,
  under,
  type World,
} from './model/hole';
export { jumpOdds } from './model/jump-odds';
export { landingsSeen } from './model/landing';
export { loft } from './model/loft';
export {
  burningAt,
  looseAt,
  MATCH,
  type MatchAt,
  matchQuads,
} from './model/match';
export {
  type Drawn,
  lyingAt,
  MATCHBOX,
  type MatchboxAt,
  matchboxQuads,
} from './model/matchbox';
export { DEEPEST_FLOOR, type Edge, maze, type RolledMaze } from './model/maze';
export {
  boardFacets,
  type BoardShape,
  type Hung,
  type SignMount,
} from './model/mount';
export { pillQuads } from './model/pill';
export { plant } from './model/plant';
export { planted, plantedWord } from './model/planted';
export { type Plaque, plaqueQuads, plaquesSeen } from './model/plaque';
export {
  type Beyond,
  beyondOf,
  carried,
  farSideOf,
  isBeyond,
  isPortal,
  maintenanceOf,
  pastDoorway,
  roomBeyond,
  wayThrough,
} from './model/portal';
export { hasPortals, PORTALS } from './model/portal-counts';
export { doorwayMiddle, portalNear, portalsNear } from './model/portal-near';
export { portalLaw, portalsOf } from './model/portals';
export type {
  EyeRaised,
  Gazing,
  GroundPose,
  Heading,
  InRoom,
  Located,
  Pose,
  Posed,
  Spotted,
  Standing,
  Stationed,
  WallMounted,
} from './model/pose';
export {
  fineOf,
  HOME_TAX,
  matchboxPriceOf,
  matchesPriceOf,
  RESURRECTION_TAX,
  teleportTaxAfter,
} from './model/price';
export {
  blended,
  box,
  face,
  type Facet,
  facet,
  forward,
  minus,
  plus,
  type Quad,
  squared,
  UP,
} from './model/quad';
export {
  type Cell,
  type Floored,
  type InRoomOf,
  isRoom,
  type Room,
  roomAt,
  roomKey,
} from './model/room';
export { calledAs, roomNumber } from './model/room-number';
export {
  opens,
  parent,
  ringsFrom,
  seenFrom,
  type Sight,
  sight,
  slabRooms,
  type Step,
  stepped,
  STEPS,
  straightSteps,
  type View,
  withBelow,
} from './model/rooms';
export {
  endsOf,
  isSold,
  isViewers,
  type Lots,
  lotSign,
  priceOf,
  type Sign,
  type Signed,
  signFacets,
  type SignKind,
  signPost,
  signsSeen,
  type WithLots,
} from './model/sale';
export { closedSides, inPlace, type Setting, settingOf } from './model/setting';
export { pillOn, type Shelf, shelfOf } from './model/shelf';
export {
  type Joined,
  joinedTo,
  type Suite,
  suiteOf,
  suitesOf,
} from './model/suite';
export { type RolledTraits, traits } from './model/traits';
export { type DoorWall, isSameWall } from './model/wall-frame';
export { mazeWalls, type Walls } from './model/walls';
export { isOutside, type Outside, type Whereabouts } from './model/whereabouts';
export { WALL_HALF } from '@/cube/shared/lib/room-shape';
export type { Vec3 } from '@/gpu/shared/view';
export {
  cross3 as cross,
  dot3 as dot,
  scaled as times,
  unit3 as unit,
} from '@/gpu/shared/view';
