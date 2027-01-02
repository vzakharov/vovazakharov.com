/** What a rehearsal does with a page of a player's. */
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';
import type { Sized } from '@/kernel/shared/typings';

import {
  base64url,
  type Heard,
  heardSchema,
  type Seating,
  seatingSchema,
} from '@/cube/shared/backend-protocol';
import { carriedAddress, planted, type Pose } from '@/cube/entities/world';

import { sealed } from '@/cube-backend/shared/session';

import {
  pageOnClock,
  readAt,
  type RehearsalClock,
  SLOW_FRAME_MS,
} from './rehearsal-clock';

import { PHONE } from '@/cube/scripts/lib/cube-page';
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

/** How many times a page is drawn anew at a shot's detail before it is taken: each frame is made of the last few. */
const SETTLES = 4;

/** How long a page that may draw no more is given for those, in milliseconds. */
const SETTLES_IN_MS = 20_000;

/** The middle of the page, where only the canvas draws. */
const MIDDLE = { x: 200, y: 150, width: 400, height: 200 };

/** The share of its pixels a side at which that tells a room from none. */
const GLANCED = 0.25;

/** More bytes than a PNG of `MIDDLE` at that share takes while the canvas shows no more than a glow. */
const DRAWN_BYTES = 1600;

/** Where a browser keeps who is signed in, as the cube's account feature names it. */
const IDENTITY_KEY = 'cube.player';

const satSchema = z.array(seatingSchema);

/**
 * Page source that has whatever watches an element's size told of it again once
 * the page has more or fewer pixels to it: a canvas is drawn anew for a shot,
 * though its box is as it was. Unlike a player's zoom, DevTools changes how many
 * there are without telling the page.
 */
const TOLD_OF_PIXELS = `(() => {
  const frame = requestAnimationFrame.bind(globalThis);
  const watching = new Map();
  const Sizes = ResizeObserver;
  globalThis.ResizeObserver = class extends Sizes {
    observe(element, options) {
      super.observe(element, options);
      const watched = watching.get(this) ?? new Map();
      watching.set(this, watched.set(element, options));
    }
    unobserve(element) {
      super.unobserve(element);
      watching.get(this)?.delete(element);
    }
    disconnect() {
      super.disconnect();
      watching.delete(this);
    }
  };
  let density = devicePixelRatio;
  const look = () => {
    frame(look);
    if (devicePixelRatio === density) return;
    density = devicePixelRatio;
    for (const [sizes, watched] of watching)
      for (const [element, options] of [...watched]) {
        sizes.unobserve(element);
        sizes.observe(element, options);
      }
  };
  frame(look);
})()`;

/** A page's width and height, and how many pixels it has to each of theirs: one, unless told. */
type Size = Sized & { pixelRatio?: number; isMobile?: boolean };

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
  let size: Size = VIEWPORT;
  /** The share of its pixels a side the page is drawn at, but for its shots. */
  let detail = 1;
  const drawAt = async (share: number): Promise<void> => {
    const { width, height, pixelRatio = 1, isMobile = false } = size;
    await tab.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: pixelRatio * share,
      mobile: isMobile,
    });
  };
  /** Gives the page another size than every page starts with, or that one again. */
  const sized = async (next: Size = VIEWPORT): Promise<void> => {
    size = next;
    await drawAt(detail);
  };
  /** Has the page drawn at `share` of its pixels a side at least while `look` looks at it. */
  const finely = async <T>(look: () => Promise<T>, share = 1): Promise<T> => {
    if (detail >= share) return look();
    await drawAt(share);
    const seen = await look();
    await drawAt(detail);
    return seen;
  };
  const press = async (code: string, isDown: boolean) =>
    tab.send('Input.dispatchKeyEvent', {
      type: isDown ? 'keyDown' : 'keyUp',
      code,
      key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code,
    });
  /** Has the page draw at `refreshes` more and then stop; `Infinity` has it go on. */
  const drawOnly = async (refreshes: number): Promise<void> => {
    await tab.evaluate(`window.drawOnly?.(${String(refreshes)})`, z.unknown());
  };
  /** Resolves once the page has drawn `frames` more, which `go` may set off. */
  const drawn = async (
    frames: number,
    go?: () => Promise<void>,
  ): Promise<void> => {
    const from = await tab.evaluate('window.drawn', z.number());
    await go?.();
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
  /**
   * Resolves once the page has drawn `frames` more and, while its clock goes,
   * what moves there has come as far as so many slow frames take it: quick ones
   * move it by next to nothing.
   */
  const movedOn = async (frames: number): Promise<void> => {
    const from = await tab.evaluate('window.moved', z.number());
    await drawn(frames);
    const to = String(from + frames * SLOW_FRAME_MS);
    await poll(
      async () =>
        clockNow().rate === 0 ||
        tab.evaluate(`window.moved >= ${to}`, z.boolean()),
      { timeoutMs: STARTS_IN_MS, everyMs: 50, missing: 'Nothing moves on' },
    );
  };
  /** Resolves once the canvas shows the rooms, which it does when their shaders are compiled. */
  const shown = async (): Promise<void> =>
    finely(async () => {
      const { pixelRatio = 1 } = size;
      const scale = GLANCED / (pixelRatio * Math.max(detail, GLANCED));
      await poll(
        async () => {
          const clip = { ...MIDDLE, scale };
          const shot = await shotOf(tab, { format: 'png', clip });
          return shot.length > DRAWN_BYTES;
        },
        { timeoutMs: STARTS_IN_MS, everyMs: 200, missing: 'No room was drawn' },
      );
    }, GLANCED);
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
        source: `${TOLD_OF_PIXELS};
          ${pageOnClock(clock)};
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
  /** Has the page go by `clock`, whatever the rig's reads. */
  const goBy = async (clock: RehearsalClock): Promise<void> => {
    await tab.evaluate(`window.hurry?.(${JSON.stringify(clock)})`, z.unknown());
  };
  /** Resolves once the page has settled, drawing no more than that takes: each frame more is seconds' work. */
  const settled = async (): Promise<void> =>
    drawn(SETTLES, async () => drawOnly(SETTLES));
  /**
   * Shoots the page once it `isReady` at a shot's detail. Its clock stands
   * meanwhile, or what the shot is of would be over by then.
   */
  const shotTo = async (
    file: string,
    isReady: () => Promise<unknown>,
    share?: number,
  ): Promise<void> => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const taken = async (): Promise<Buffer> =>
      shotOf(tab, { format: 'jpeg', quality: 82 });
    const stilled = async (): Promise<Buffer> => {
      const real = Date.now();
      await goBy({ real, world: readAt(clockNow(), real), rate: 0 });
      const still = await finely(async () => {
        await isReady();
        return taken();
      }, share);
      await drawOnly(Infinity);
      await goBy(clockNow());
      return still;
    };
    const shot = detail < 1 ? await stilled() : await taken();
    fs.writeFileSync(file, shot);
    process.stdout.write(`shot ${path.relative(REPO_ROOT, file)}\n`);
  };
  return {
    id,
    load,
    open,
    drawn: movedOn,
    shown,
<<<<<<< HEAD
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
=======
    goBy,
    ...pick(tab, 'evaluate', 'send'),
    sized,
    /** Makes the page a phone's, a small upright touch screen, or a desktop's again. */
    phoned: async (isPhone: boolean): Promise<void> => {
      await tab.send('Emulation.setTouchEmulationEnabled', {
        enabled: isPhone,
>>>>>>> origin/main
      });
      await sized(
        isPhone ? { ...PHONE, pixelRatio: 2, isMobile: true } : undefined,
      );
    },
    /** Has the page drawn at `share` of its pixels a side, but for its shots: the fewer, the faster. */
    drawAt: async (share: number): Promise<void> => {
      detail = share;
      await drawAt(share);
    },
    /** Opens the cube anew with the player at `pose`. */
    standAt: async (pose: Pose): Promise<void> => {
      await open(`/cube#${await carriedAddress(planted, pose)}`);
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
    /** Shoots the page, with `share` of its pixels a side at least. */
    shoot: async (file: string, share?: number): Promise<void> =>
      shotTo(file, settled, share),
    /** Shoots the page as it stands, though it may draw no more. */
    caught: async (file: string): Promise<void> =>
      shotTo(file, async () => Promise.race([settled(), sleep(SETTLES_IN_MS)])),
  };
}
