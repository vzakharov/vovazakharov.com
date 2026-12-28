/**
 * The planet the island stands on, and a place on it as a direction, as
 * latitude and longitude in radians, or as a cell of a cube's face. Positions
 * are metres from its centre, +Y north, Greenwich on +X, east toward −Z.
 */

export type { Coast } from './coast';
export {
  type Face,
  type FacePoint,
  FACES,
  faceToSphere,
  sphereToFace,
} from './cube';
export {
  crossEdge,
  type CubeCell,
  type Direction,
  DIRECTIONS,
  edgePoint,
  EDGES,
  type GridCell,
  isAlongU,
  isForward,
  neighbour,
} from './cube-edges';
export { type LatLon, latLonToUnit, northAt, unitToLatLon } from './geo';
export { type Elevated, R } from './globe';
export {
  arc,
  cross,
  dot,
  length,
  type Round,
  scaled,
  sub,
  sum,
  turnAbout,
  unit,
  type Vec3,
} from './vec3';
