import { type Setting, squareWalls } from '@/cube/entities/world';

/** A room of floor `n`, of four walls and with no door or hole, under `grain`. */
export const shut = (grain: number, n = 4): Setting => ({
  room: { n, x: 3n, y: 5n },
  ...squareWalls([true, true, true, true]),
  doors: [false, false, false, false],
  hole: null,
  grain,
  plenty: 1,
  isRestroom: false,
  isByTrack: false,
  dress: n,
});
