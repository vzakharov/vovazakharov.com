import assert from 'node:assert/strict';
import { it } from 'node:test';

import { whichMic } from './which-mic';

const heard = (deviceId: string, label: string) =>
  ({ kind: 'audioinput', deviceId, label }) as const;

const AIRPODS = heard('air', 'AirPods Pro (Bluetooth)');
const BY_DEFAULT = heard('default', 'Default - AirPods Pro (Bluetooth)');
const LAPTOP = heard('own', 'MacBook Pro Microphone (Built-in)');
const SPEAKERS = {
  kind: 'audiooutput',
  deviceId: 'out',
  label: 'MacBook Pro Speakers (Built-in)',
} as const;

it('is the computer’s own in place of wireless headphones’', () => {
  const own = { deviceId: 'own' };
  assert.deepEqual(whichMic([SPEAKERS, BY_DEFAULT, AIRPODS, LAPTOP]), own);
  const hands = heard('hf', 'Headset (WH-1000XM4 Hands-Free AG Audio)');
  const array = heard('own', 'Microphone Array (Realtek(R) Audio)');
  assert.deepEqual(whichMic([hands, array]), own);
});

it('is whichever the system has chosen otherwise', () => {
  const wired = heard('usb', 'Blue Yeti (046d:0ab7)');
  assert.deepEqual(whichMic([wired, AIRPODS, LAPTOP]), {});
  assert.deepEqual(whichMic([BY_DEFAULT, AIRPODS, SPEAKERS]), {});
  assert.deepEqual(whichMic([heard('', ''), heard('', '')]), {});
  const phone = [heard('bt', 'Bluetooth headset'), heard('sp', 'Speakerphone')];
  assert.deepEqual(whichMic(phone), {});
  assert.deepEqual(whichMic([]), {});
});
