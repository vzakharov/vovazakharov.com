import type { Command } from '@/cube/shared/backend-protocol';
import { restroomWhere } from '@/cube/entities/ledger';
import { roomAt, showingAt } from '@/cube/entities/world';

import { isPushService } from '@/cube-backend/shared/web-push';

import { type Floor, paceIn, type Ready, WIRE_S } from '../../floor';
import { PUSHED_FOR, retold } from './telling';

/** How long after a creature comes alive the first push about it waits, in milliseconds: the page that shows it is deployed after the server that tells of it. */
const FIRST_WAITS = 30 * 60_000;

/** The most browsers one player is told by. */
const MOST_BROWSERS = 10;

/** Has the browser at `endpoint` be told when a creature of its player's wakes, or no more; past `MOST_BROWSERS`, the one seen longest ago is not. */
export const notifying =
  (
    { endpoint, isWanted }: Extract<Command, { do: 'notify' }>,
    floor: Floor,
  ): Ready =>
  (orderer) => {
    const { ledger } = floor;
    const { account, epochMs } = orderer;
    if (!isPushService(endpoint)) return 'no-push-service';
    retold(floor, orderer, () => {
      if (isWanted) {
        ledger.keepBrowser(endpoint, account, epochMs);
        for (const old of ledger.browsersOf(account).slice(0, -MOST_BROWSERS))
          ledger.dropBrowser(old);
      } else if (ledger.ownerOf(endpoint) === account)
        ledger.dropBrowser(endpoint);
    });
    return null;
  };

/** Keeps at `epochMs` that no browser answers to `endpoint` any more. */
export function lost(floor: Floor, endpoint: string, epochMs: number): void {
  const { ledger } = floor;
  const account = ledger.ownerOf(endpoint);
  if (account === null) return;
  retold(floor, { account, epochMs }, () => {
    ledger.dropBrowser(endpoint);
  });
}

/**
 * Keeps that the browser at `endpoint` has shown its player the push they were
 * last sent. An address nobody is told by changes nothing.
 */
export function shownIn({ ledger }: Floor, endpoint: string): void {
  const account = ledger.ownerOf(endpoint);
  const pushed = account === null ? null : ledger.lastPushed(account);
  if (pushed !== null) ledger.keepShown(pushed.creature);
}

/**
 * Pushes to everybody whose creature is up for a showing at `now` and who has
 * yet to be shown that; answers with when the next push may be due, null for
 * never. It is repeated at every showing until a browser has shown one. A push
 * does not say what it is about, so no player has two out at once.
 */
export function pushedBy(floor: Floor, now: number): number | null {
  const { ledger, altered, push } = floor;
  let next: number | null = null;
  for (const { creature, account, aliveAt } of ledger.unshownSince(
    now - PUSHED_FOR,
  )) {
    const endpoints = ledger.browsersOf(account);
    const room = restroomWhere(altered(), creature);
    if (endpoints.length === 0 || room === null) continue;
    const pace = paceIn(roomAt(room));
    /** When this one is next due, with nothing of its player's out. */
    const due = () => {
      const out = ledger.lastPushed(account)?.pushedUntil ?? -Infinity;
      const epochMs = Math.max(now, aliveAt + FIRST_WAITS, out + 1000 * WIRE_S);
      const { stirsAt, endsAt } = showingAt(pace, { epochMs });
      return { at: Math.ceil(Math.max(epochMs, stirsAt)), endsAt };
    };
    const { at, ...showing } = due();
    if (at <= now) {
      const endsAt = Math.floor(showing.endsAt);
      ledger.keepPushed(creature, endsAt);
      push({ endpoints, endsAt });
    }
    next = Math.min(next ?? Infinity, at <= now ? due().at : at);
  }
  return next;
}
