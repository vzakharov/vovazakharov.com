import { pick } from '@/kernel/shared/lib/collections';

<<<<<<< HEAD
import { pack, unpack } from '@/cube/shared/console';
import {
  isEmpty,
  type Keeping,
  type Kept,
  keptCopySchema,
  newTo,
} from '@/cube/shared/keeping';
=======
import type { Keeping, Kept } from '@/cube/shared/keeping';
>>>>>>> origin/main
import type { Opener } from '@/cube/entities/player';

import { keptKey, markOf } from './cube-key';
import type { Union, UnionAsked, WithPlayer } from './drive-union';
import { unitedAside } from './drive-union-aside';
import { grantFor, type Pass, WithdrawnError } from './grant';

<<<<<<< HEAD
const FILE = 'kept.json';

/** What `kept.json` holds: everything kept, as `pack` packs it. */
const heldSchema = z.object({ kept: z.string() }).nullable();

=======
>>>>>>> origin/main
/** How long after a change the Drive copy is brought up to it, in milliseconds. */
const WRITES_AFTER_MS = 30_000;

/** How long after a try that failed the next is made, in milliseconds. */
const RETRIES_AFTER_MS = 3 * 60_000;

/** How long signing out waits for the last write, in milliseconds. */
const LEAVES_WITHIN_MS = 15_000;

/**
 * How the player's Drive stands: `kept` up to what this browser has, or about
 * to be; `late` where the last try failed, to be made again; `shut` where the
 * cube has no way into it until the player signs in anew.
 */
export type DriveState = 'kept' | 'late' | 'shut';

/** Whose Drive is open to this page, and what opens it. */
type Link = Opener & WithPlayer;

/** The second copy of what a signed-in player keeps, in their own Drive. */
export type DriveCopy = {
  /** Opens `owner`'s Drive by `opener`, and by `pass` while it lasts, and merges the two copies. */
  open: (owner: string, opener: Opener, pass?: Pass | null) => void;
  /** Writes what has changed now rather than in a while: the page may be going. */
  hurry: () => void;
  /** Writes once more, and once that is done drops the player's things from this browser. */
  leave: () => Promise<void>;
  /** Shuts the Drive; settles once nothing more will be written there. */
  shut: () => Promise<void>;
};

/**
 * The Drive copy of what `keeping` holds, `told` how it stands, each write made
 * by `unite`, one at a time.
 */
export function driveCopy(
  keeping: Keeping,
  told: (state: DriveState) => void,
  unite: (asked: UnionAsked) => Promise<Union> = unitedAside,
): DriveCopy {
  let link: Link | null = null;
  /** The pass each Drive was last opened with. */
  const passes = new WeakMap<Link, Pass>();
  let changed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** The last write asked for, which the next one waits for. */
  let last: Promise<unknown> = Promise.resolve();

  const tokenFor = async (to: Link): Promise<string> => {
    const known = passes.get(to);
    if (known === undefined || known.endsAt < Date.now()) {
      const { pass } = await grantFor(pick(to, 'refresh'));
      passes.set(to, pass);
      return pass.bearer;
    }
    return known.bearer;
  };

  /** Makes one of the player's Drive copy and this browser's; answers what both now hold where it `isLast`. */
  const merged = async (to: Link, isLast: boolean): Promise<Kept | null> => {
    changed = false;
    const drive = await tokenFor(to);
    // Another device may have deleted the player's data, and the account begun
    // anew since: the folder is then no more this player's to read or write.
    const key = await keptKey(drive);
    if (key === null || (await markOf(key)) !== to.mark)
      throw new WithdrawnError();
<<<<<<< HEAD
    const packed = heldSchema.parse(await folder.read(token, FILE));
    const theirs = keptCopySchema.parse(
      packed === null ? {} : await unpack(packed.kept),
    );
    await keeping.merge(to.player, theirs);
    const ours = await keeping.all(to.player);
    if (ours !== null && !isEmpty(newTo(theirs, ours)))
      await folder.write(token, FILE, { kept: await pack(ours) });
    return ours;
=======
    if (!(await keeping.keeps())) return null;
    const { player } = to;
    const { gained, both } = await unite({ drive, player, isLast });
    if (gained !== null) keeping.gain(player, gained);
    return both;
>>>>>>> origin/main
  };

  const later = (wait: number): void => {
    timer ??= setTimeout(write, wait);
  };

  const unschedule = (): void => {
    clearTimeout(timer);
    timer = undefined;
  };

  /** `merged` once the write before is through, telling how it went. */
  const carried = async (to: Link, isLast = false): Promise<Kept | null> => {
    unschedule();
    const before = last;
    const working = (async () => {
      await before;
      return merged(to, isLast);
    })();
    last = working.catch(() => null);
    try {
      const both = await working;
      if (link === to) told('kept');
      return both;
    } catch (error) {
      passes.delete(to);
      if (link !== to) throw error;
      if (error instanceof WithdrawnError) {
        link = null;
        told('shut');
      } else {
        changed = true;
        told('late');
        later(RETRIES_AFTER_MS);
      }
      throw error;
    }
  };

  /** Writes with nobody waiting for it: how it goes, `told` hears. */
  function write(): void {
    unschedule();
    if (link === null) return;
    carried(link).catch((error: unknown) => {
      if (!(error instanceof WithdrawnError)) reportError(error);
    });
  }

  keeping.subscribe((event) => {
    if (event !== 'wrote' || link === null) return;
    changed = true;
    later(WRITES_AFTER_MS);
  });

  return {
    open: (owner, opener, pass = null) => {
      link = { player: owner, ...opener };
      if (pass !== null) passes.set(link, pass);
      write();
    },
    hurry: () => {
      if (changed) write();
    },
    leave: async () => {
      if (link === null) return;
      const to = link;
      const timeout = Promise.withResolvers<never>();
      const waited = setTimeout(() => {
        timeout.reject(new Error('Google Drive takes too long'));
      }, LEAVES_WITHIN_MS);
      try {
        const both = await Promise.race([carried(to, true), timeout.promise]);
        keeping.finish();
        if (both !== null) await keeping.drop(to.player, both);
      } finally {
        clearTimeout(waited);
      }
    },
    shut: async () => {
      link = null;
      unschedule();
      await last;
    },
  };
}
