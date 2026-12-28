/** What a rehearsal does with a page of a player's. */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { PACED_RATE } from '@/gpu/shared/frame';

import {
  base64url,
  NEWS,
  type News,
  PRESENCE,
  type Presence,
  SEATED,
  type Seated,
  SEATING,
  type Seating,
} from '@/cube/shared/backend-protocol';
import { encodeAddress, planted, type Pose } from '@/cube/entities/world';

import { sealed } from '@/cube-backend/shared/session';

import { pageOnClock, readAt, type RehearsalClock } from './rehearsal-clock';

import { poll } from '@/kernel/scripts/lib/poll';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { shotOf, type Tab } from '@/scene/scripts/lib/cdp';

/** The one origin of this machine the Worker lets a page of in from. */
export const SITE = 'http://localhost:3000';

/** An ID, a key or a mark of nobody's, as the backend spells one. */
export const anyId = (): string =>
  base64url(crypto.getRandomValues(new Uint8Array(32)));

/** Known to this run's own Worker alone, so nothing it seals opens anywhere else. */
export const SECRET = anyId();

export const STARTS_IN_MS = 180_000;

/** The middle of the page, where only the canvas draws. */
const MIDDLE = { x: 200, y: 150, width: 400, height: 200, scale: 1 };

/** More bytes than a PNG of `MIDDLE` takes while the canvas is one flat colour. */
const DRAWN_BYTES = 8000;

/** Where a browser keeps who is signed in, as the cube's account feature names it. */
const IDENTITY_KEY = 'cube.player';

const HEARD = z.array(z.union([NEWS, SEATED, PRESENCE]));
const SAT = z.array(SEATING);

/** A player's page: its tab, and what a rehearsal does with it. */
export type PlayerPage = ReturnType<typeof playerPage>;

export function playerPage(
  tab: Tab,
  id: string,
  clockNow: () => RehearsalClock,
) {
  /** What the page runs before its own scripts, each opening's in place of the last. */
  const scripts: string[] = [];
  const mark = anyId();
  const press = async (code: string, isDown: boolean) =>
    tab.send('Input.dispatchKeyEvent', {
      type: isDown ? 'keyDown' : 'keyUp',
      code,
      key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code,
    });
  /**
   * Resolves once the page has drawn `frames` more. On a slow clock a fast
   * display's animation frames, which `window.drawn` counts, come closer than
   * `PACED_RATE`, and the cube draws one of many: so the clock, unless it
   * stands, is to go on by as many paced frames too, and the one under way.
   */
  const drawn = async (frames: number): Promise<void> => {
    const from = await tab.evaluate(
      '({ count: window.drawn, at: performance.now() })',
      z.object({ count: z.number(), at: z.number() }),
    );
    const until = from.at + ((frames + 1) * 1000) / PACED_RATE;
    await poll(
      async () =>
        tab.evaluate(
          `window.drawn >= ${String(from.count + frames)} && ${clockNow().rate === 0 ? 'true' : `performance.now() >= ${String(until)}`}`,
          z.boolean(),
        ),
      {
        timeoutMs: STARTS_IN_MS,
        everyMs: 50,
        missing: 'The page draws nothing',
      },
    );
  };
  /** Resolves once the canvas shows the rooms, which it does when their shaders are compiled. */
  const shown = async (): Promise<void> => {
    await poll(
      async () => {
        const shot = await shotOf(tab, { format: 'png', clip: MIDDLE });
        return shot.length > DRAWN_BYTES;
      },
      { timeoutMs: STARTS_IN_MS, everyMs: 200, missing: 'No room was drawn' },
    );
  };
  /** Page source that has the player signed in from `now` on. */
  const signedInAt = async (now: number): Promise<string> => {
    const session = await sealed(SECRET, { publicId: id, mark }, new Date(now));
    const identity = JSON.stringify({ id, session });
    return `localStorage.setItem('${IDENTITY_KEY}', ${JSON.stringify(identity)})`;
  };
  /** Opens `address` of the site anew, with the player signed in or out, and waits for the world to let them in. */
  const open = async (address: string, isGuest = false): Promise<void> => {
    const clock = clockNow();
    const account = isGuest
      ? `localStorage.removeItem('${IDENTITY_KEY}')`
      : await signedInAt(readAt(clock, Date.now()));
    const last = scripts.pop();
    if (last !== undefined) {
      await tab.send('Page.removeScriptToEvaluateOnNewDocument', {
        identifier: last,
      });
    }
    const { identifier } = z.object({ identifier: z.string() }).parse(
      await tab.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `${pageOnClock(clock)};
          if (location.origin === '${SITE}') ${account};`,
      }),
    );
    scripts.push(identifier);
    await tab.send('Page.navigate', { url: 'about:blank' });
    await tab.send('Page.navigate', { url: `${SITE}${address}` });
    await poll(
      async () =>
        tab.evaluate(
          `(window.told ?? []).some(({ news }) => news === 'answer') && window.drawn > 3`,
          z.boolean(),
        ),
      {
        timeoutMs: STARTS_IN_MS,
        everyMs: 200,
        missing: 'The world never let the page in',
      },
    );
  };
  return {
    id,
    open,
    drawn,
    shown,
    ...pick(tab, 'evaluate', 'send'),
    /** Opens the cube anew with the player at `pose`. */
    standAt: async (pose: Pose): Promise<void> => {
      const at = await encodeAddress(planted, {
        hatch: null,
        fell: 1,
        at: pose,
      });
      await open(`/cube#${at}`);
      await shown();
    },
    /** Leaves the cube, as one who closes the page. */
    leave: async (): Promise<void> => {
      await tab.send('Page.navigate', { url: 'about:blank' });
    },
    press: async (code: string): Promise<void> => {
      await press(code, true);
      await press(code, false);
    },
    hold: async (code: string): Promise<void> => {
      await press(code, true);
    },
    release: async (code: string): Promise<void> => {
      await press(code, false);
    },
    click: async (label: string): Promise<void> => {
      await poll(
        async () =>
          tab.evaluate(
            `(() => {
              const button = [...document.querySelectorAll('button')].find(
                ({ textContent }) => textContent === ${JSON.stringify(label)},
              );
              button?.click();
              return button !== undefined;
            })()`,
            z.boolean(),
            { userGesture: true },
          ),
        { timeoutMs: 20_000, everyMs: 200, missing: `No button says ${label}` },
      );
    },
    /** All the page has heard since it opened. */
    heard: async (): Promise<Array<News | Seated | Presence>> =>
      tab.evaluate('window.told', HEARD),
    /** All the page has said of what its player does at arcade machines since it opened. */
    sat: async (): Promise<Seating[]> => tab.evaluate('window.sat', SAT),
    shoot: async (file: string): Promise<void> => {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(
        file,
        await shotOf(tab, { format: 'jpeg', quality: 82 }),
      );
      process.stdout.write(`shot ${path.relative(REPO_ROOT, file)}\n`);
    },
  };
}
