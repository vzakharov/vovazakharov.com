/**
 * The planet the island stands on: its size, and a place on it as a direction,
 * as latitude and longitude in radians, or as a cell on one of six cube faces.
 * World positions are metres from the planet's centre, +Y north along the axis,
 * Greenwich on +X, east toward −Z.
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
