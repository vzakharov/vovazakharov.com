/**
 * The weather every world shares, by latitude: how warm the air is, which way
 * the wind blows, how readily it rains; and the grid of cells a climate is
 * solved on. Latitude and longitude are in degrees here, where `globe`'s are in
 * radians; temperatures are in °C.
 */

export {
  beltRainRate,
  convergenceLatitude,
  currentAnomaly,
  landSwing,
  LAPSE,
  saturation,
  seaSwing,
  subsidence,
  windAt,
  zonalTemperature,
} from './model/circulation';
export {
  columnLongitude,
  fractionalCell,
  KM_PER_DEGREE,
  rowLatitude,
  sampleCells,
  wrappedColumn,
} from './model/climate-grid';
