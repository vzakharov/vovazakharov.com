import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Item, itemSchema } from './item.ts';

const sticky = (id: string, updated: string): Item => ({
  kind: 'sticky',
  id,
  updated,
  author: 'agent:lead',
  x: 0,
  y: 0,
  text: id,
  color: 'yellow',
  w: 200,
});

const T1 = '2026-11-06T10:00:00.000Z';

describe('Item', () => {
  it('takes every kind', () => {
    const items: unknown[] = [
      sticky('a', T1),
      {
        kind: 'zone',
        id: 'z',
        updated: T1,
        author: 'u_x',
        x: 0,
        y: 0,
        title: 'Star',
        w: 900,
        h: 600,
      },
      {
        kind: 'image',
        id: 'i',
        updated: T1,
        author: 'u_x',
        x: 1,
        y: 2,
        src: 'images/a.webp',
        w: 300,
      },
      {
        kind: 'text',
        id: 't',
        updated: T1,
        author: 'agent:lead',
        x: 0,
        y: 0,
        text: 'Island',
        size: 'h1',
      },
      {
        kind: 'line',
        id: 'l',
        updated: T1,
        author: 'agent:lead',
        from: 'a',
        to: 't',
        dashed: true,
      },
    ];
    for (const item of items) itemSchema.parse(item);
  });

  it('refuses an image from anywhere but beside the page', () => {
    assert.throws(() =>
      itemSchema.parse({
        kind: 'image',
        id: 'i',
        updated: T1,
        author: 'u_x',
        x: 0,
        y: 0,
        src: 'https://example.com/a.png',
        w: 300,
      }),
    );
  });

  it('refuses an id that is not one word', () => {
    assert.throws(() => itemSchema.parse(sticky('a/b', T1)));
  });
});
