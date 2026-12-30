import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Drawing } from '@/cube/shared/backend-protocol';

import { drawnFile } from './drawn-file';

const DRAWING: Drawing = [
  { kind: 'ballpoint', ink: 0x1c_2f_8f, points: [1, 2, 3, 4] },
  { kind: 'ballpoint', ink: 0x00_50_08, points: [5, 6] },
  { kind: 'ballpoint', ink: 0x1c_2f_8f, points: [7, 8] },
];

describe('the file of a drawing', () => {
  it('has every line in the order it was drawn, in the pen it was drawn with', async () => {
    assert.equal(
      await drawnFile('cat-in-a-mug', DRAWING, ['head', 'left-eye']),
      `import type { Drawn } from '../model/drawn';

const PEN_1 = { kind: 'ballpoint', ink: 0x1c_2f_8f } as const;
const PEN_2 = { kind: 'ballpoint', ink: 0x00_50_08 } as const;

/** What \`cat-in-a-mug\` climbs out of. */
export const CAT_IN_A_MUG = {
  head: { ...PEN_1, points: [1, 2, 3, 4] },
  'left-eye': { ...PEN_2, points: [5, 6] },
  'line-2': { ...PEN_1, points: [7, 8] },
} satisfies Drawn;
`,
    );
  });
});
