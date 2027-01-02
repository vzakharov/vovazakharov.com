import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';

import { showingAt } from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';

import { paceIn } from '@/cube-backend/features/orders/index.test-only';

import { ANNA, ONE, pinned, restroom } from './drawings.test-kit';
import { DEEP, type Page, type standing } from './world.test-kit';

type World = ReturnType<typeof standing>;

export const MINUTE_MS = 60_000;
export const DAY_MS = 24 * 60 * MINUTE_MS;

/** The address of a browser, `named` something. */
export const browser = (named: string): string =>
  `https://fcm.googleapis.com/fcm/send/${named}`;

/** An order to have that browser be told. */
export const notify = (named: string) =>
  ({ do: 'notify', endpoint: browser(named), isWanted: true }) as const;

/** An order to have it be told no more. */
export const unnotify = (named: string) =>
  ({ ...notify(named), isWanted: false }) as const;

/** The showing of the creature of Anna's going on at `epochMs`, or else the next. */
export const showingFrom = (epochMs: number) =>
  showingAt(paceIn(restroom), { epochMs });

/** When the first push is due about the creature of Anna's that came alive at `bornAt`, and when that one runs out. */
export function firstOf(bornAt: number) {
  const from = bornAt + 30 * MINUTE_MS;
  const { stirsAt, endsAt } = showingFrom(from);
  return { at: Math.max(stirsAt, from), endsAt };
}

/** What `page` was last told its player has yet to hear of. */
export const wokenOf = (page: Page): readonly string[] | undefined =>
  page.told
    .flatMap((event) => ('news' in event && 'woken' in event ? [event] : []))
    .at(-1)?.woken;

/** Rings the alarm of `world` each time it is due until `epochMs`, and has whatever was sent be answered. */
export async function until(world: World, epochMs: number): Promise<void> {
  world.elapse((epochMs - world.clock.now) / (60 * MINUTE_MS));
  await setImmediate();
}

/** A world where a creature has just come alive out of Anna's drawing, and her page, she in `DEEP`. */
export async function awoken() {
  const { world, hung } = await pinned();
  const creature: Creature = { ...ONE, pinnedAt: hung().receipt.at };
  world.made.creatures = [creature];
  world.restart();
  const anna = await world.signedIn(ANNA);
  await anna.stand(DEEP);
  return { world, anna, creature, bornAt: world.clock.now };
}

/** The same once her browser is to be told. */
export async function pushed() {
  const { world, anna, ...its } = await awoken();
  assert.equal(await anna.ask(notify('hers')), null);
  return { world, anna, ...its };
}
