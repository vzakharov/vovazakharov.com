import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { agreed, doingOf, doneOf } from './verbs';

describe('agreed', () => {
  it('goes by how many there are', () => {
    const said = ['CARRY OFF', 'CATCH', 'BE', 'HAVE', 'GO', 'PLAY'];
    assert.deepEqual(
      said.map((verb) => agreed(verb, true)),
      ['CARRIES OFF', 'CATCHES', 'IS', 'HAS', 'GOES', 'PLAYS'],
    );
    assert.equal(agreed('BE', false), 'ARE');
    assert.equal(agreed('CARRY OFF', false), 'CARRY OFF');
  });
});

describe('doneOf and doingOf', () => {
  it('change the verb and leave what follows it', () => {
    const verbs = ['STAMP', 'PUT OUT', 'BAKE', 'TIDY AWAY', 'GRAB', 'QUIZ'];
    assert.deepEqual(
      verbs.map((verb) => doneOf(verb)),
      ['STAMPED', 'PUT OUT', 'BAKED', 'TIDIED AWAY', 'GRABBED', 'QUIZZED'],
    );
    assert.deepEqual(
      verbs.map((verb) => doingOf(verb)),
      [
        'STAMPING',
        'PUTTING OUT',
        'BAKING',
        'TIDYING AWAY',
        'GRABBING',
        'QUIZZING',
      ],
    );
  });
});
