export { WALL_HALF } from '@/cube/shared/lib/room-shape';
export {
    cross3 as cross,
    dot3 as dot,
    scaled as times,
    unit3 as unit
} from '@/gpu/shared/view';
export type { Vec3 } from '@/gpu/shared/view';
export {
    decodeAddress,
    encodeAddress, type Address, type Hatched
} from './model/address';
export {
    UNALTERED, alteredBy, purseOf, type Altered, type Held,
    type Purse, type WithAltered
} from './model/altered';
export {
    arrivedHome,
    arrivedOn,
    lookingOut, wayOut, type WayOut
} from './model/arrival';
export { shutOf, type Shut } from './model/chart';
export {
    DOORWAY_CLEAR,
    DOORWAY_DEEP, doorFrame,
    doorLeaf, fromOtherSide,
    leafLine, type Ajar, type Facing
} from './model/door';
export {
    EXIT, doorSides, mazeDoored,
    wallsAround,
    withOpen, type Doored,
    type Doors
} from './model/doorway';
export { eastKind, openingsOf, type Opened } from './model/doorways';
export { chargeFor, pocketed, type Find, type Left } from './model/find';
export {
    DROP, descend, eyeInFrame,
    offTo, placed, type Eastward, type Placed
} from './model/frame';
export { HOLE_SIDE, faces } from './model/geometry';
export { firstPortal, hintFacets, hintsSeen } from './model/hint';
export {
    floorsOf,
    fromHole,
    holeMiddle, holeQuarter,
    holesOf, under, type HoleOf, type InQuarter,
    type Quarter, type World
} from './model/hole';
export { jumpOdds } from './model/jump-odds';
export { landingsSeen } from './model/landing';
export { loft, type Ring } from './model/loft';
export {
    MATCH, burningAt,
    looseAt, matchQuads, type MatchAt
} from './model/match';
export {
    MATCHBOX, lyingAt, matchboxQuads, type Drawn, type MatchboxAt
} from './model/matchbox';
export { DEEPEST_FLOOR, maze, type Edge, type RolledMaze } from './model/maze';
export {
    boardFacets,
    type BoardShape,
    type Hung,
    type SignMount
} from './model/mount';
export { PILL_RADIUS, pillQuads } from './model/pill';
export { plant } from './model/plant';
export { planted, plantedWord } from './model/planted';
export { plaqueQuads, plaquesSeen, type Plaque } from './model/plaque';
export {
    beyondOf,
    carried,
    farSideOf,
    isBeyond,
    isPortal,
    maintenanceOf,
    pastDoorway,
    roomBeyond,
    wayThrough, type Beyond
} from './model/portal';
export { PORTALS, hasPortals } from './model/portal-counts';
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
    WallMounted
} from './model/pose';
export {
    HOME_TAX, RESURRECTION_TAX,
    SCORE_PRICE, fineOf, matchboxPriceOf,
    matchesPriceOf, teleportTaxAfter
} from './model/price';
export {
    UP, blended,
    box,
    face, forward,
    minus,
    plus, squared, type Facet, type Quad
} from './model/quad';
export {
    isRoom, roomAt,
    roomKey, type Cell,
    type Floored,
    type InRoomOf, type Room
} from './model/room';
export { calledAs, roomNumber } from './model/room-number';
export {
    STEPS, opens,
    parent,
    ringsFrom,
    seenFrom, sight,
    slabRooms, stepped, straightSteps, withBelow, type Sight, type Step, type View
} from './model/rooms';
export {
    endsOf, isSold,
    isViewers, lotSign,
    priceOf, signFacets, signPost,
    signsSeen, type Holdings, type Lots, type Sign, type SignKind, type Signed, type WithLots
} from './model/sale';
export { closedSides, inPlace, settingOf, type Setting } from './model/setting';
export { pillOn, shelfOf, type Shelf } from './model/shelf';
export {
    joinedTo, suiteOf,
    suitesOf, type Joined, type Suite
} from './model/suite';
export { traits, type RolledTraits } from './model/traits';
export { isSameWall, type DoorWall } from './model/wall-frame';
export { mazeWalls, type Walls } from './model/walls';
export { isOutside, type Outside, type Whereabouts } from './model/whereabouts';
