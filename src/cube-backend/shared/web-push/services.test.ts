import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isPushService } from './services';

describe('isPushService', () => {
  it('knows the services browsers are told by', () => {
    for (const endpoint of [
      'https://fcm.googleapis.com/fcm/send/abc:def',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://wns2-par02p.notify.windows.com/w/?token=abc',
      'https://web.push.apple.com/abc',
    ])
      assert.ok(isPushService(endpoint), endpoint);
  });

  it('knows nothing else, however alike', () => {
    for (const endpoint of [
      'http://fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com.evil.example/fcm/send/abc',
      'https://evil.example/fcm.googleapis.com',
      'https://fcm.googleapis.com@evil.example/',
      'https://somebody@fcm.googleapis.com/',
      'https://fcm.googleapis.com:8443/',
      'https://eviLpush.apple.com/',
      'https://push.apple.com.evil.example/',
      'https://localhost/',
      'https://169.254.169.254/',
      'data:text/plain,hello',
    ])
      assert.ok(!isPushService(endpoint), endpoint);
  });
});
