import assert from 'node:assert/strict';
import test from 'node:test';

import { bulgeAt } from './bulge';
import { cryAt, strainingAt } from './cry';
import { lampsLeft } from './lamps';
import { criesFrom, instantsOf, SHEET, TRUE } from './nights.test-kit';
import { twitchAt } from './twitch';

await test('a drawing is silent by day, and cries the more and the louder the nearer the night is', () => {
  for (const oclock of [5, 12, 16]) assert.equal(criesFrom(oclock).length, 0);
  const [first = [], second = [], night = []] = [18, 19, 20].map((oclock) =>
    criesFrom(oclock),
  );
  assert.ok(first.length > 0 && first.length < 80, String(first.length));
  assert.ok(second.length > 1.4 * first.length, String(second.length));
  assert.ok(night.length > 1.4 * second.length, String(night.length));
  assert.ok(night.length < 0.9 * (3600 / 11), String(night.length));
  const [quiet, loud] = [first, night].map(
    (cries) =>
      cries.reduce((sum, { loudness }) => sum + loudness, 0) / cries.length,
  );
  assert.ok(quiet !== undefined && loud !== undefined);
  assert.ok(
    loud > 1.7 * quiet && loud < 1,
    `${String(quiet)}, ${String(loud)}`,
  );
});

await test('a cry is told of a while before it begins', () => {
  const cries = criesFrom(20);
  const early = cries.filter(({ sinceEpoch }) => {
    const before = cryAt(SHEET, TRUE, { epochMs: (sinceEpoch - 1) * 1000 });
    return before?.sinceEpoch === sinceEpoch;
  });
  assert.ok(early.length > 0.9 * cries.length, String(early.length));
  for (const { seconds } of cries)
    assert.ok(seconds >= 2.5 && seconds <= 7.5, String(seconds));
});

await test('its lines jerk, its paper bulges and its lamps falter only while its voice strains, and the more the harder', () => {
  const seen = instantsOf(60, 50)
    .flat()
    .map((epochMs) => {
      const straining = strainingAt(SHEET, TRUE, { epochMs });
      const relief = bulgeAt(SHEET, TRUE, { epochMs });
      return {
        strained: straining?.strained ?? null,
        isJerked: twitchAt(SHEET, TRUE, { epochMs }).shown !== null,
        bulges: relief === null ? 0 : relief(0.5, 0.75),
        dims: 1 - lampsLeft(SHEET, TRUE, { epochMs }),
      };
    });
  const still = seen.filter(({ strained }) => strained === null);
  assert.ok(still.length > 0);
  for (const { isJerked, bulges, dims } of still)
    assert.deepEqual([isJerked, bulges, dims], [false, 0, 0]);
  const [least, most] = [
    [0, 0.3],
    [0.7, 1],
  ].map(([from = 0, to = 1]) => {
    const those = seen.filter(
      ({ strained }) => strained !== null && strained >= from && strained <= to,
    );
    assert.ok(those.length > 50, String(those.length));
    const mean = (of: (one: (typeof seen)[number]) => number): number =>
      those.reduce((sum, one) => sum + of(one), 0) / those.length;
    return [
      mean(({ isJerked }) => Number(isJerked)),
      mean(({ bulges }) => bulges),
      mean(({ dims }) => dims),
    ];
  });
  for (const [nth, hard] of (most ?? []).entries())
    assert.ok(
      hard > 1.4 * (least?.[nth] ?? Infinity),
      `${String(least)}, ${String(most)}`,
    );
});
