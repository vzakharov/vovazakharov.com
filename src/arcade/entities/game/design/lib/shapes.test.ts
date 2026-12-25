import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { everyShape, formsOf } from './shapes';

describe('the shapes of so many cells', () => {
  it('are each there once, however they are turned', () => {
    const counts = [1, 2, 3, 4, 5].map((cells) => everyShape(cells).length);
    assert.deepEqual(counts, [1, 1, 2, 7, 18]);
  });

  it('turn in a box of their own and come round to where they were', () => {
    for (const shape of everyShape(4)) {
      const forms = formsOf(shape);
      const side = Math.max(...forms.flatMap((form) => form.flat())) + 1;
      const [first = []] = forms;
      let form = first;
      for (const next of [...forms.slice(1), first]) {
        form = form.map(([x, y]) => [side - 1 - y, x] as const);
        assert.deepEqual(next, form);
        assert.ok(next.flat().every((at) => at >= 0));
      }
    }
  });
});
