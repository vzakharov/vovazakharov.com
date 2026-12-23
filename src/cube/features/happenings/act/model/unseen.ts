import { onSide, openSides, shutSides, sideAt } from '../../solid';
import { type Act, heard, NOTHING, sounding } from './staging';

/** The floor from which a knock comes more often than a hand would knock. */
const INSISTENT = 20;

/** Knocking from inside a wall. */
export const knock: Act = (staging) => {
  const { setting, n, chance } = staging;
  const side = sideAt(shutSides(setting), chance('side'));
  if (side === null) return NOTHING;
  const source = onSide(setting, side, 0.15 + 0.7 * chance('spot'), 0.22, 0);
  const knocks = n >= INSISTENT ? 7 : 3;
  return heard(
    Array.from({ length: knocks }, (_, index) =>
      sounding(staging, 'knock', source, 0.5, [index * 0.45, 0.3]),
    ).flat(),
  );
};

/** Steps going away through a doorway, nobody making them. */
export const footsteps: Act = (staging) => {
  const { setting, lastsFor, chance } = staging;
  const side = sideAt(openSides(setting), chance('side'));
  if (side === null) return NOTHING;
  return heard(
    sounding(staging, 'steps', onSide(setting, side, 0.5, 0, 0.05), 0.5, [
      0,
      lastsFor,
    ]),
  );
};
