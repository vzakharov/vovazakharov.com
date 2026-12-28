/**
 * The cube's inside as it was planted, the same for everyone: floors of rooms,
 * their walls, doors, holes and portals, and the shapes and prices of what is
 * found there. In room sides: x east, y up, z south. Furnishing is `decor`'s,
 * what goes on by itself `happenings`', what players changed `ledger`'s.
 */

export {
  type Address,
  decodeAddress,
  encodeAddress,
  type Hatched,
} from './model/address';
export { armsHand } from './model/arms-hand';
export {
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
  type Laid,
  mazeDoored,
  wallsAround,
  withOpen,
} from './model/doorway';
export {
  type Find,
  type Gifted,
  type Left,
  pocketed,
  purchaseOf,
} from './model/find';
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
export {
  BALL_AT,
  HAND_LOOSE,
  HAND_PINCH,
  type HandPose,
  heldBetween,
  OVER_BALL,
  PRESSING,
} from './model/hand-shape';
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
export { isLanding, landingsSeen } from './model/landing';
export { loft } from './model/loft';
export {
  burningAt,
  MATCH,
  type MatchAt,
  matchAt,
  matchQuads,
} from './model/match';
export { type Drawn, MATCHBOX, matchboxQuads } from './model/matchbox';
export { maze, type RolledMaze } from './model/maze';
export { type Arm, cellsAt, type Edge } from './model/maze-arms';
export type { GridSquare } from './model/maze-bends';
export { DEEPEST_FLOOR, type Sown } from './model/maze-dice';
export { CELL_SIDE } from './model/maze-lens';
export {
  alongOf,
  OPENINGS,
  type Way,
  wayAcross,
  wayWithin,
} from './model/maze-ways';
export {
  boardFacets,
  type BoardShape,
  type Hung,
  type HungFlat,
  type SignMount,
} from './model/mount';
export { ownPen, ownSheet } from './model/own';
export { capAt, type LyingPen, penQuads, purchaseOfPen } from './model/pen';
export { PEN_SHAPES } from './model/pen-build';
export { FIRST_PEN, inkOf } from './model/pen-ink';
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
export { portalLaw, portalsOf, squaresLedTo } from './model/portals';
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
  ThingAt,
  WallMounted,
} from './model/pose';
export {
  BOX_IN_MATCHES,
  type Levy,
  priceOf,
  type Purchase,
  taxOf,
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
  type WithQuads,
} from './model/quad';
export { type Restroom, restroomBy, restroomsOf } from './model/restroom';
export {
  type Cell,
  type Floored,
  type InRoomOf,
  isRoom,
  type Room,
  roomAt,
  roomKey,
  type Sided,
  type Step,
  stepped,
  STEPS,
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
  type Sign,
  type Signed,
  signFacets,
  type SignKind,
  signPost,
  signsSeen,
  type WithLots,
} from './model/sale';
export {
  closedSides,
  inPlace,
  type InSetting,
  type Setting,
  settingOf,
} from './model/setting';
export {
  looseKey,
  type LooseSheet,
  SHEET_SIZE,
  SHEET_TACK,
  sheetBack,
  sheetFacets,
  sheetKey,
} from './model/sheet';
export { pillOn, type Shelf, shelfOf } from './model/shelf';
export {
  type Joined,
  joinedTo,
  type Suite,
  suiteOf,
  suitesOf,
} from './model/suite';
export { isOpenable, lyingAt, type Takeable } from './model/takeable';
export {
  distinctSquares,
  squareHolding,
  squareKey,
  wallsToTell,
} from './model/told-walls';
export { type RolledTraits, traits } from './model/traits';
export {
  type DoorWall,
  type EastOrSouth,
  isSameWall,
  wallAcross,
} from './model/wall-frame';
export { eastKind } from './model/wall-kinds';
export type { Walls } from './model/walls';
export { isOutside, type Outside, type Whereabouts } from './model/whereabouts';
export { WALL_HALF } from '@/cube/shared/lib/room-shape';
export type { Vec3 } from '@/gpu/shared/view';
export {
  cross3 as cross,
  dot3 as dot,
  scaled as times,
  unit3 as unit,
} from '@/gpu/shared/view';
