import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { overlaps, viewFor, WHOLE_BOARD } from './view.ts';

const SCREEN = { width: 400, height: 800 };
const CAMERA = { x: 0, y: 0, zoom: 1 };

describe('viewFor', () => {
  it('draws the screen and half a screen past each edge, in board units', () => {
    assert.deepEqual(viewFor(CAMERA, SCREEN, 1).area, {
      x: -200,
      y: -400,
      width: 800,
      height: 1600,
    });
    assert.deepEqual(viewFor({ x: 0, y: 0, zoom: 0.5 }, SCREEN, 1).area, {
      x: -400,
      y: -800,
      width: 1600,
      height: 3200,
    });
  });

  it('stays the same view through a short pan, and changes on a long one', () => {
    const view = viewFor(CAMERA, SCREEN, 1);
    assert.equal(viewFor({ ...CAMERA, x: -100 }, SCREEN, 1, view), view);
    const far = viewFor({ ...CAMERA, x: -180 }, SCREEN, 1, view);
    assert.notEqual(far, view);
    assert.equal(far.area.x, -20);
  });

  it('draws the whole board from afar, wherever the camera goes', () => {
    const far = { ...CAMERA, zoom: 0.05 };
    const view = viewFor(far, SCREEN, 1);
    assert.equal(view.area, WHOLE_BOARD.area);
    assert.equal(viewFor({ ...far, x: -9000 }, SCREEN, 1, view), view);
  });

  it('asks for pictures at least as fine as the screen shows, at most √2 finer', () => {
    for (const zoom of [0.013, 0.05, 0.3, 0.71, 1, 1.9, 3]) {
      const { picturePixels } = viewFor({ ...CAMERA, zoom }, SCREEN, 1);
      assert.ok(picturePixels >= zoom - 1e-9, `${picturePixels} for ${zoom}`);
      assert.ok(
        picturePixels <= zoom * Math.SQRT2 + 1e-9,
        `${picturePixels} for ${zoom}`,
      );
    }
  });

  it('counts a screen of three pixels to a point as two', () => {
    assert.equal(
      viewFor(CAMERA, SCREEN, 3).picturePixels,
      viewFor(CAMERA, SCREEN, 2).picturePixels,
    );
  });
});

describe('overlaps', () => {
  const box = { x: 0, y: 0, width: 10, height: 10 };

  it('tells a box that reaches in from one that only touches', () => {
    assert.ok(overlaps(box, { x: 9, y: 9, width: 5, height: 5 }));
    assert.ok(!overlaps(box, { x: 10, y: 0, width: 5, height: 5 }));
  });

  it('has the whole board hold any box', () => {
    assert.ok(overlaps(WHOLE_BOARD.area, { ...box, x: -40_000 }));
  });
});
