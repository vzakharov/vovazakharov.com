/** Finds the rooms of creatures' strolls in the planted world off the page's own thread, laying the maze about their homes on the way. */
import { answerWith } from '@/cube/shared/web-worker';
import { maze, planted } from '@/cube/entities/world';
import { strollIn } from '@/cube/features/creatures';

import type { Strolls } from './strolls-protocol';

answerWith<Strolls>(async ({ key, asked }) => ({
  answer: { key, visits: await strollIn(planted, maze(planted), asked) },
  transfer: [],
}));
