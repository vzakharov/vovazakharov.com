import { z } from 'zod';

import { type Room, roomNumber } from '@/cube/entities/world';

import { sayable } from './sayable';

const WAYS = ['numbers', 'words'] as const;
type Way = (typeof WAYS)[number];

/** How this build calls every room of every floor. */
const WAY = z
  .enum(WAYS)
  .default('numbers')
  .parse(process.env.NEXT_PUBLIC_CUBE_ROOMS);

/**
 * What `room` is called on its floor, where no two are called alike: its
 * `roomNumber` in figures, `#238`, or said aloud, `dey`.
 */
export function calledAs(room: Room, way: Way = WAY): string {
  const number = roomNumber(room);
  return way === 'words' ? sayable(number) : `#${number}`;
}

/** The most letters of a room's sign in one row. */
const ROW_LETTERS = 19;

/**
 * `text` in rows of `ROW_LETTERS` at most: broken after its hyphens where it
 * has any, else in as few as hold it, all but the last as long.
 */
export function rowsOf(text: string): string[] {
  if (!text.includes('-')) {
    const long = Math.ceil(text.length / Math.ceil(text.length / ROW_LETTERS));
    return Array.from({ length: Math.ceil(text.length / long) }, (_, i) =>
      text.slice(i * long, (i + 1) * long),
    );
  }
  const rows: string[] = [];
  for (const part of text.split(/(?<=-)/)) {
    const row = rows.at(-1);
    if (row === undefined || row.length + part.length > ROW_LETTERS)
      rows.push(part);
    else rows[rows.length - 1] = row + part;
  }
  return rows;
}
