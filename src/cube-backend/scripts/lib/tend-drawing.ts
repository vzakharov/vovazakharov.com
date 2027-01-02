import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import {
  backendOf,
  type Drawing,
  DRAWING_PATH,
  entriesSchema,
  type Entry,
  type Hung,
  LEDGER_PATH,
  NOBODYS_ID,
  roomKeySchema,
  strokesSchema,
} from '@/cube/shared/backend-protocol';

import { signedTending, type Tending } from '@/cube-backend/shared/tending';

import { playerNamed } from './player-named';
import { sent } from './signed-request';

import { shownIn, told } from '@/cube/scripts/lib/told';

/** The fate each ask that is of one gives a drawing. */
const FATED = { hide: 'hidden', 'let-be': null } as const;

/** What `by` is where a drawing is to name its player no more. */
const NOBODY = 'nobody';

/** Text somebody may have left empty. */
const typedSchema = z
  .string()
  .optional()
  .transform((text) => (text === '' ? undefined : text));

/**
 * One thing asked for, as text from outside: `strokes` are their JSON,
 * `pinnedAt` the moment the ledger's receipt gives, `by` a player by name or
 * public ID, and `from` another world's name.
 */
const askedForSchema = z.object({
  room: roomKeySchema,
  ask: z
    .string()
    .pipe(z.enum(['hide', 'let-be', 'redraw', 'undo-redraw', 'sign', 'bring'])),
  pinnedAt: typedSchema,
  strokes: typedSchema,
  by: typedSchema,
  from: typedSchema,
});

type AskedFor = z.input<typeof askedForSchema>;

type Asked = z.output<typeof askedForSchema>;

/** The world a drawing is brought from, or its player is of: its `entries`, and what it shows in the restroom asked about, null where that was not asked. */
type Elsewhere = { entries: readonly Entry[]; shown: Drawing | null };

/** The drawing `entries` have in the restroom asked about; throws where that is none, or not the one pinned then. */
function hungIn(entries: readonly Entry[], { room, pinnedAt }: Asked): Hung {
  const hung = entries.find(
    (entry) => entry.about === 'drawing' && entry.room === room,
  );
  if (hung?.about !== 'drawing') throw new Error(`No drawing hangs in ${room}`);
  const { at } = hung.receipt;
  if (pinnedAt !== undefined && pinnedAt !== String(at)) {
    throw new Error(
      `The drawing in ${room} was pinned at ${at}, not ${pinnedAt}`,
    );
  }
  return hung;
}

/** What to sign to have the drawing another world `shown` brought, as the player's its receipt there names or the one `asked` for, if any. */
function bringing(
  entries: readonly Entry[],
  asked: Asked,
  there: Elsewhere,
): Tending {
  const { room, by } = asked;
  const { receipt, licence } = hungIn(there.entries, asked);
  if (by === undefined && receipt.by === NOBODYS_ID)
    throw new Error(`The drawing in ${room} is nobody’s, so say by whom`);
  if (licence === undefined)
    throw new Error(`The drawing in ${room} was pinned with no licence`);
  if (there.shown === null) throw new Error('No strokes to bring');
  const own =
    by === undefined
      ? receipt
      : { ...receipt, by: playerNamed([...entries, ...there.entries], by) };
  return {
    room,
    brought: { ...pick(own, 'by', 'at'), licence, strokes: there.shown },
  };
}

/** What to sign for what is `asked`, by how `entries` have the drawing now, and those of the world it names, if any; throws where it cannot be done. */
export function tendingFor(
  entries: readonly Entry[],
  askedFor: AskedFor,
  there: Elsewhere | null = null,
): Tending {
  const asked = askedForSchema.parse(askedFor);
  const { ask, strokes, by } = asked;
  if (strokes !== undefined && ask !== 'redraw')
    throw new Error(`There are strokes to redraw it with, and “${ask}”`);
  if (ask === 'bring') {
    if (there === null) throw new Error('No world to bring it from');
    return bringing(entries, asked, there);
  }
  if ((by !== undefined || there !== null) && ask !== 'sign')
    throw new Error(`There is a player or a world to sign it by, and “${ask}”`);
  const named = pick(hungIn(entries, asked), 'room', 'seq');
  switch (ask) {
    case 'redraw': {
      if (strokes === undefined)
        throw new Error('No strokes to redraw it with');
      return { ...named, strokes: strokesSchema.parse(JSON.parse(strokes)) };
    }
    case 'undo-redraw': {
      return { ...named, strokes: null };
    }
    case 'sign': {
      if (by === undefined) throw new Error('No player to sign it by');
      if (by === NOBODY) return { ...named, by: NOBODYS_ID };
      const known = [...entries, ...(there?.entries ?? [])];
      return { ...named, by: playerNamed(known, by) };
    }
    case 'hide':
    case 'let-be': {
      return { ...named, fate: FATED[ask] };
    }
    default: {
      return ask satisfies never;
    }
  }
}

const toldBy = async (backend: string): Promise<Entry[]> =>
  entriesSchema.parse(await told(backend, LEDGER_PATH));

/** What the world `asked` names, if any, has to say. */
async function elsewhere(asked: AskedFor): Promise<Elsewhere | null> {
  const { from, ask, room } = askedForSchema.parse(asked);
  if (from === undefined) return null;
  const backend = backendOf(from);
  return {
    entries: await toldBy(backend),
    shown: ask === 'bring' ? await shownIn(backend, room) : null,
  };
}

/** Has the server at `backend` do what is `asked`, signed at `now` under its `secret`, as `sent` does. */
export async function tended(
  backend: string,
  secret: string,
  asked: AskedFor,
  now: Date,
): Promise<void> {
  const tending = tendingFor(
    await toldBy(backend),
    asked,
    await elsewhere(asked),
  );
  await sent(backend, DRAWING_PATH, await signedTending(secret, tending, now));
}
