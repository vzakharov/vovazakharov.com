/**
 * A map as it is painted: the rooms found, whole or as the paths through them,
 * and what the player bought or left there. The rooms and the view come from
 * `chart`, the canvas and its colours from `canvas`.
 */

export { chooseMapStyle, onMapStyle } from './model/map-style';
export { drawingOf, type Told } from './ui/paint';
