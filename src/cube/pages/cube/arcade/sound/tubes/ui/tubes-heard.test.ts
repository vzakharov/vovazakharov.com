import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { themeOf } from '@/cube/entities/theme';
import { equipped } from '@/cube/features/decor';
import { plantedSetting } from '@/cube/features/player';
import type { Mouthpieces } from '@/cube/features/sound';

import { standingIn } from '../../../../machines';
import { tubesHeard } from './tubes-heard';

const ROOM = { n: 10, x: 241n, y: 241n };
const SETTING = plantedSetting(ROOM);
/** The machines of a room of the arcade's. */
const MACHINES = standingIn(
  SETTING,
  equipped(SETTING, themeOf(ROOM.n)).cabinets,
  ROOM,
  () => assert.fail('a machine is heard without being drawn'),
);

/** An ear in the middle of their room. */
const EAR = {
  ...ROOM,
  u: 0.5,
  v: 0.5,
  yaw: 0,
  elevation: 0,
  eyeAbove: 0.33,
  scale: 1,
};

/** What one outlet was told: how long what it plays is, in seconds, how loud each frame has it, and that it is done with. */
type Told = { lasts: number[]; loud: number[]; isGone: boolean };

/** Tubes heard by a clock the test sets, and what their outlets were told. */
function listening() {
  const context = { currentTime: 3 };
  const told: Told[] = [];
  const outlet: Mouthpieces['outlet'] = () => {
    const one: Told = { lasts: [], loud: [], isGone: false };
    told.push(one);
    return {
      context,
      sound: ({ samples, rate }) => {
        one.lasts.push(samples.length / rate);
      },
      place: ({ levels }) => {
        one.loud.push(levels.heard);
      },
      letGo: () => {
        one.isGone = true;
      },
    };
  };
  return { context, told, tubes: tubesHeard({ outlet }) };
}

describe('tubesHeard', () => {
  it('has every machine of a room heard once as it comes on', () => {
    const { told, tubes } = listening();
    tubes.hear(MACHINES, EAR);
    tubes.hear([], EAR);
    assert.ok(MACHINES.length > 1);
    assert.equal(told.length, MACHINES.length);
    for (const { lasts, loud } of told) {
      assert.equal(lasts.length, 1);
      assert.ok(loud.every((level) => level > 0));
    }
    assert.ok(new Set(told.map(({ lasts }) => lasts[0])).size > 1);
  });

  it('has nothing heard of one too far to be missed', () => {
    const { told, tubes } = listening();
    tubes.hear(MACHINES, { ...EAR, x: EAR.x + 3n });
    assert.equal(told.length, 0);
  });

  it('follows one for as long as it sounds, and then lets it go', () => {
    const { context, told, tubes } = listening();
    tubes.hear(MACHINES.slice(0, 1), EAR);
    context.currentTime += 1;
    tubes.hear([], EAR);
    assert.deepEqual([told[0]?.loud.length, told[0]?.isGone], [2, false]);
    context.currentTime += 5;
    tubes.hear([], EAR);
    assert.deepEqual([told[0]?.loud.length, told[0]?.isGone], [2, true]);
  });

  it('lets all of them go with the page', () => {
    const { told, tubes } = listening();
    tubes.hear(MACHINES, EAR);
    tubes.dispose();
    assert.ok(told.every(({ isGone }) => isGone));
  });
});
