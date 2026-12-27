/**
 * What the views of a board have in common: where the bodies are between two
 * ticks, the cells and what lies behind them, the sparks, the radar. Where the
 * eye stands is up to `views` and `afar`.
 */

export {
  type Acting,
  type Actor,
  type Painter,
  playerSpot,
  type Playing,
  type Shown,
  shownOf,
  type WithPlaying,
} from './lib/actors';
export { gleamOf, writeOver } from './lib/cues';
export {
  darken,
  eachPlace,
  type Flat,
  layBodies,
  layRoad,
  layTiles,
  pictureOfActor,
  tileAt,
} from './lib/flat';
export { backdropOf, groundOf } from './lib/ground';
export { layRadar, radarSideOf } from './lib/radar';
export { shakeOf, sparksOf } from './lib/sparks';
export { layStanding } from './lib/stand';
export { darkOf, FACES, GRAIN, surfacesOf, type Terrain } from './lib/surface';
export {
  type Figured,
  type Gaze,
  type Lofty,
  type Sighting,
  swollen,
  type Walled,
  writtenBy,
} from './model/sight';
