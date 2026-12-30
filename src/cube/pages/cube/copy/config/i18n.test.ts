import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  DAILY_GIFT,
  FIRST_GIFT,
  GIFTED_TO,
} from '@/cube/shared/backend-protocol';

import { COPY } from './i18n';

it('names the gifts the server gives, and leaves no slot for one', () => {
  const daily = `${String(DAILY_GIFT)} on every day you come by with ${String(GIFTED_TO - DAILY_GIFT)} or less`;
  const more = daily.replace(' on', ' more on');
  const { offer, menu } = COPY;
  assert.ok(offer.short.includes(daily));
  assert.ok(offer.nobody.includes(`get ${String(FIRST_GIFT)} to start with`));
  const about = menu.aboutText.join('\n');
  assert.ok(about.includes(`get ${String(FIRST_GIFT)} to start with`));
  assert.ok(about.includes(more));
  assert.doesNotMatch([offer.short, offer.nobody, about].join('\n'), /[{}]/);
});
