/** What a rehearsal does with a page of a player's. */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import {
  base64url,
  type Heard,
  heardSchema,
  type Seating,
  seatingSchema,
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

/**
 * How long a server is given to answer, or a page to draw what it is to. On a
 * machine with no GPU, a room new to one page can take minutes to compile while
 * another page draws.
 */
export const STARTS_IN_MS = 600_000;

/** The pages' size. A small one draws the faster on a machine with no GPU. */
const VIEWPORT = { width: 800, height: 500 };

/** The middle of the page, where only the canvas draws. */
const MIDDLE = { x: 200, y: 150, width: 400, height: 200, scale: 1 };

/** More bytes than a PNG of `MIDDLE` takes while the canvas is one flat colour. */
const DRAWN_BYTES = 8000;

/** Where a browser keeps who is signed in, as the cube's account feature names it. */
const IDENTITY_KEY = 'cube.player';

const satSchema = z.array(seatingSchema);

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
  /** Resolves once the page has drawn `frames` more. */
  const drawn = async (frames: number): Promise<void> => {
    const from = await tab.evaluate('window.drawn', z.number());
    await poll(
      async () =>
        tab.evaluate(`window.drawn >= ${String(from + frames)}`, z.boolean()),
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
  /** Loads `address` of the site anew, with the player signed in or out. */
  const load = async (address: string, isGuest = false): Promise<void> => {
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
  };
  /** `load`s an address that starts a walk, and waits for the world to let the player in. */
  const open = async (address: string, isGuest = false): Promise<void> => {
    await load(address, isGuest);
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
    load,
    open,
    drawn,
    shown,
    ...pick(tab, 'evaluate', 'send', 'on'),
    /** Has the browser let the site notify its player, as it would once they say it may. */
    letNotify: async (): Promise<void> => {
      await tab.send('Browser.grantPermissions', {
        origin: SITE,
        permissions: ['notifications'],
        browserContextId: tab.contextId,
      });
    },
    /** Has the page drawn at `detail` of its pixels a side: the fewer, the faster. */
    drawAt: async (detail: number): Promise<void> => {
      await tab.send('Emulation.setDeviceMetricsOverride', {
        ...VIEWPORT,
        deviceScaleFactor: detail,
        mobile: false,
      });
    },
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
    heard: async (): Promise<Heard[]> =>
      tab.evaluate('window.told', heardSchema.array()),
    /** All the page has said of what its player does at arcade machines since it opened. */
    sat: async (): Promise<Seating[]> => tab.evaluate('window.sat', satSchema),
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
