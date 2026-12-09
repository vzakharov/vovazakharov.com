import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  aimOf,
  flown,
  parseBurst,
  parseShot,
  parseSize,
  shotSpecs,
} from './shoot-args';

describe('shoot-args', () => {
  it('flies along the heading on the great circle', () => {
    const degree = (Math.PI / 180) * 6_371_000;
    const north = flown(parseShot('n:10,20,100,0'), degree);
    assert.ok(Math.abs(north.lat - 11) < 1e-9);
    assert.ok(Math.abs(north.lon - 20) < 1e-9);
    const east = flown(parseShot('e:0,20,100,90'), degree);
    assert.ok(Math.abs(east.lat) < 1e-9);
    assert.ok(Math.abs(east.lon - 21) < 1e-9);
  });

  it('parses a shot with every optional value', () => {
    assert.deepEqual(parseShot('a-1:44,10,560,90,15,3.5'), {
      name: 'a-1',
      latDeg: 44,
      lonDeg: 10,
      height: 560,
      headingDeg: 90,
      lookDeg: 15,
      hours: 3.5,
    });
  });

  it('leaves the optional values out when not given', () => {
    assert.deepEqual(parseShot('a:-1,2,3'), {
      name: 'a',
      latDeg: -1,
      lonDeg: 2,
      height: 3,
    });
  });

  it('rejects a malformed shot', () => {
    assert.throws(() => parseShot('44,10,560'));
    assert.throws(() => parseShot('a:44,10'));
    assert.throws(() => parseShot('a:44,x,5'));
    assert.throws(() => parseShot('a:1,2,3,4,5,6,7'));
  });

  it('converts degrees to radians', () => {
    const { heading, look } = aimOf(parseShot('a:0,0,1,180,90'));
    assert.equal(heading, Math.PI);
    assert.equal(look, Math.PI / 2);
  });

  it('parses a size and collects repeated shots', () => {
    assert.deepEqual(parseSize('1600x1000'), { width: 1600, height: 1000 });
    assert.throws(() => parseSize('1600'));
    assert.deepEqual(parseBurst('4x250'), { count: 4, gapMs: 250 });
    assert.throws(() => parseBurst('0x250'));
    assert.deepEqual(
      shotSpecs(['--shot', 'a:1,2,3', '--x', '--shot', 'b:1,2,3']),
      ['a:1,2,3', 'b:1,2,3'],
    );
  });
});
