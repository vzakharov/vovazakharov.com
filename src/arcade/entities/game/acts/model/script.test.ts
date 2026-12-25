import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { completeScript, readScript, spellScript } from './script';

const spelled = (text: string): string => {
  const script = completeScript(readScript(text));
  assert.ok('acts' in script, JSON.stringify(script));
  return spellScript(script);
};

describe('a script', () => {
  it('reads what it spells', () => {
    for (const text of [
      'hunt by shoot against marchers and shooters as rail in open #7 heat 0.6',
      'gather by enter (hunt by shoot against hunters as float in open heat 0.7) against patrols as run in ledges heat 0.9 #12',
      'gather by touch as walk in maze then hunt by shoot as float in open heat 1.2 #5',
    ]) {
      assert.equal(spelled(text), text);
    }
  });

  it('has the dice say what is behind a door nobody says anything of', () => {
    const text = spelled('gather by enter as walk in open #4');
    assert.match(text, /^gather by enter \([a-z]+ .+\) as walk in open #4$/);
    assert.equal(spelled(text), text);
  });

  it('takes brackets for a door', () => {
    const [act] = readScript('gather (hunt by shoot) as walk #2').acts;
    assert.ok(act !== undefined);
    const { genome, inside } = act;
    assert.deepEqual(genome.chain, ['enter']);
    assert.equal(inside?.genome.aim, 'hunt');
  });

  it('says what it does not know, in brackets too', () => {
    const { unknown } = readScript('gather (hunt by sneezing) then yodel');
    assert.deepEqual(unknown, ['sneezing', 'yodel']);
  });
});
