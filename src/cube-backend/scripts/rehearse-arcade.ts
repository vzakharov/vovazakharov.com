/**
 * Plays two players at one arcade machine in the browser, against the cube's
 * Worker on this machine: one plays, and the other, beside them, is told that
 * the machine is taken and sees the game on it; they open the page anew in the
 * middle of it and find the play where it is; then the player steps away, and
 * the machine is anybody's again. A frame of both pages is taken with the
 * world's clock stopped, so the two show one instant.
 *
 *   pnpm rehearse:arcade                 # frames to tmp/cube/together/
 *   pnpm rehearse:arcade --out <dir>     # frames there instead
 *
 * It takes ports 3000 and 8787, as `rehearse-cube.ts` does.
 */
import assert from 'node:assert/strict';
import path from 'node:path';

import type { Seated } from '@/cube/shared/backend-protocol';

import {
  framesIn,
  FROM,
  isSo,
  once,
  playedFor,
  SLOWED,
} from './lib/rehearsal-cues';
import type { PlayerPage } from './lib/rehearsal-page';
import { rehearsed } from './lib/rehearsal-rig';

import {
  BEFORE_GLASS,
  cabinetForTwo,
  standing,
} from '@/cube/scripts/lib/cabinets';
import { flag } from '@/kernel/scripts/lib/argv';
import { say } from '@/kernel/scripts/lib/say';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = framesIn('together');

/** How far round the glass from the player the watcher stands, in radians. */
const ASKEW = 0.75;

/** The machine played, on the arcade floor. */
const CABINET = cabinetForTwo(10, Number(flag('nth') ?? 0), ASKEW);

/** What the stick and button do, by the key held and for how many of the world's milliseconds. */
const MOVES = [
  ['KeyD', 700],
  ['Space', 200],
  ['KeyW', 500],
  ['KeyA', 900],
  ['Space', 200],
  ['KeyS', 500],
] as const;

/** All `page` has heard of machines. */
const machinesTo = async (page: PlayerPage): Promise<Seated[]> =>
  (await page.heard()).filter((said) => 'seat' in said);

const reads = async (page: PlayerPage, line: string): Promise<void> =>
  once(
    async () =>
      isSo(page, `document.body.innerText.includes(${JSON.stringify(line)})`),
    `Nothing says: ${line}`,
  );

await rehearsed(async ({ hurry, player, worldNow }) => {
  await hurry(FROM, 1);
  const [plays, watches] = [await player(), await player()];
  // Neither page takes the other's being looked at for its own being left.
  await inTurn([plays, watches], async ({ send }) => {
    await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  });
  await plays.standAt(standing(CABINET, BEFORE_GLASS));
  const beside = standing(CABINET, BEFORE_GLASS, ASKEW);
  await watches.standAt(beside);
  await reads(watches, 'to play');

  const passes = async (ms: number): Promise<void> =>
    playedFor(plays, worldNow, ms);
  /** Shoots both pages at one instant. */
  const shoot = async (what: string): Promise<void> => {
    await hurry(worldNow(), 0);
    await inTurn([plays, watches], async (page) => page.drawn(3));
    await plays.shoot(path.join(FRAMES, `together-${what}-player.jpg`));
    await watches.shoot(path.join(FRAMES, `together-${what}-watcher.jpg`));
    await hurry(worldNow(), SLOWED);
  };
  const played = async (): Promise<void> =>
    inTurn(MOVES, async ([key, ms]) => {
      await plays.hold(key);
      await passes(ms);
      await plays.release(key);
    });

  // At the full rate a page that takes ten seconds over a frame loses its
  // connection, and what is told meanwhile never reaches it.
  await hurry(worldNow(), SLOWED);
  await plays.press('KeyE');
  await once(
    async () => (await machinesTo(watches)).some(({ seat }) => seat === 'coin'),
    'No coin was ever told of',
  );
  await reads(watches, 'Somebody is playing');
  // The card before the game is put away.
  await plays.hold('Space');
  await passes(300);
  await plays.release('Space');
  await played();
  await shoot('playing');
  const said = (await machinesTo(watches)).filter(
    (word) => word.seat === 'press',
  );
  say(`${String(said.length)} words of the play so far`);
  assert.ok(
    said.some(({ presses }) => presses.length > 0),
    'no move of the play was ever told of',
  );

  await hurry(worldNow(), 1);
  await watches.standAt(beside);
  await hurry(worldNow(), SLOWED);
  await passes(1500);
  // A page too slow to answer pings is let go of, and told anew.
  await reads(watches, 'Somebody is playing');
  await shoot('late');
  const [coin] = await machinesTo(watches);
  assert.equal(coin?.seat, 'coin', 'who comes late is told of the play first');

  // The first may have the machine ask about their score, which the second leaves unanswered.
  await plays.press('KeyE');
  await plays.press('KeyE');
  await once(
    async () => (await machinesTo(watches)).at(-1)?.seat === 'free',
    'The machine was never let go of',
  );
  await reads(watches, 'to play');
  await watches.press('KeyE');
  await once(
    async () => (await machinesTo(plays)).some(({ seat }) => seat === 'coin'),
    'The other never got to play',
  );
  await reads(plays, 'Somebody is playing');
  await shoot('turned');
});
