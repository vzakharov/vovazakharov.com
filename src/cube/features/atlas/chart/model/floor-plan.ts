import { maze, mazeDoored, planted, type Room } from '@/cube/entities/world';

/** The planted cube's walls and doors, which every map is drawn and sighted against. */
export const floorPlan = mazeDoored(maze(planted));

/** Whether the maze's walls about a room are laid, a frame being too short to lay them in. It has them laid if not. */
export type Laying = { isLaid: (room: Room) => boolean };
