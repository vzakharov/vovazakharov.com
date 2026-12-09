import { maze, mazeDoored, planted } from '@/cube/entities/world';

/** The planted cube's walls and doors, which every map is drawn and sighted against. */
export const floorPlan = mazeDoored(maze(planted.seed));
