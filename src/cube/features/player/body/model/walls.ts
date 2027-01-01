import {
  maze,
  mazeBuilt,
  planted,
  type Room,
  type Setting,
  settingOf,
  traits,
} from '@/cube/entities/world';

/** The planted world's maze. */
export const plantedMaze = maze(planted);

/** The planted world's walls, which of them are doors, and what there is to stand on between them. */
export const plantedWalls = mazeBuilt(plantedMaze);

/** What the planted world's rooms are like. */
export const plantedTraits = traits(planted.seed);

/** The planted world's `room`, with `hole` in its floor: left out, the room is told as having none, though it may. */
export const plantedSetting = (
  room: Room,
  hole: Setting['hole'] = null,
): Setting => settingOf(plantedWalls, plantedTraits, room, hole);
