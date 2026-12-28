import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { uncommentFrontmatter } from './paper-source.ts';

describe('uncommentFrontmatter', () => {
  it('takes the comment signs off the opening block alone', () => {
    assert.equal(
      uncommentFrontmatter(
        '% ---\n% description: >-\n%   Two\n%   lines.\n% ---\n% a comment\n\\title{T}\n',
      ),
      '---\ndescription: >-\n  Two\n  lines.\n---\n% a comment\n\\title{T}\n',
    );
  });

  it('leaves a paper that opens on anything else as it is', () => {
    const source = '% a comment\n% ---\n% date: x\n% ---\n';

    assert.equal(uncommentFrontmatter(source), source);
  });
});
