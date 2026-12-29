import { z } from 'zod';

import {
  DRAWING_PATH,
  entriesSchema,
  type Entry,
  LEDGER_PATH,
  roomKeySchema,
  strokesSchema,
} from '@/cube/shared/backend-protocol';

import { signedTending, type Tending } from '@/cube-backend/shared/tending';

import { told } from '@/cube/scripts/lib/told';

/** The fate each ask that is of one gives a drawing. */
const FATED = { hide: 'hidden', 'let-be': null } as const;

/** Text somebody may have left empty. */
const typedSchema = z
  .string()
  .optional()
  .transform((text) => (text === '' ? undefined : text));

/** One thing asked for, as text from outside: `strokes` are their JSON, `pinnedAt` the moment the ledger's receipt gives. */
<<<<<<< HEAD
const askedForSchema = z.object({
  room: roomKeySchema,
  ask: z
    .string()
    .pipe(z.enum(['retire', 'hide', 'let-be', 'redraw', 'undo-redraw'])),
  pinnedAt: typedSchema,
  strokes: typedSchema,
=======
const ASKED_FOR = z.object({
  room: ROOM_KEY,
  ask: z.string().pipe(z.enum(['hide', 'let-be', 'redraw', 'undo-redraw'])),
  pinnedAt: TYPED,
  strokes: TYPED,
>>>>>>> origin/main
});

type AskedFor = z.input<typeof askedForSchema>;

/** What to sign for what is `asked`, by how `entries` have the drawing now; throws where it cannot be done. */
export function tendingFor(
  entries: readonly Entry[],
  asked: AskedFor,
): Tending {
  const { room, ask, pinnedAt, strokes } = askedForSchema.parse(asked);
  const hung = entries.find(
    (entry) => entry.about === 'drawing' && entry.room === room,
  );
  if (hung?.about !== 'drawing') throw new Error(`No drawing hangs in ${room}`);
  const { seq, receipt } = hung;
  if (pinnedAt !== undefined && pinnedAt !== String(receipt.at)) {
    throw new Error(
      `The drawing in ${room} was pinned at ${receipt.at}, not ${pinnedAt}`,
    );
  }
  const named = { room, seq };
  if (ask === 'redraw') {
    if (strokes === undefined) throw new Error('No strokes to redraw it with');
    return { ...named, strokes: strokesSchema.parse(JSON.parse(strokes)) };
  }
  if (strokes !== undefined) {
    throw new Error(`There are strokes to redraw it with, and “${ask}”`);
  }
  if (ask === 'undo-redraw') return { ...named, strokes: null };
  return { ...named, fate: FATED[ask] };
}

/** Has the server at `backend` do `tending`, signed at `now` under its `secret`; throws of anything short of done. */
export async function sent(
  backend: string,
  secret: string,
  tending: Tending,
  now: Date,
): Promise<void> {
<<<<<<< HEAD
  const ledger = await fetch(`${backend}${LEDGER_PATH}`);
  if (!ledger.ok) throw new Error(`The ledger answered ${ledger.status}`);
  const tending = tendingFor(entriesSchema.parse(await ledger.json()), asked);
=======
>>>>>>> origin/main
  const token = await signedTending(secret, tending, now);
  const answer = await fetch(`${backend}${DRAWING_PATH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  if (!answer.ok) throw new Error(`${answer.status}: ${await answer.text()}`);
}

/** Has the server at `backend` do what is `asked`, as `sent` does. */
export async function tended(
  backend: string,
  secret: string,
  asked: AskedFor,
  now: Date,
): Promise<void> {
  const entries = ENTRIES.parse(await told(backend, LEDGER_PATH));
  await sent(backend, secret, tendingFor(entries, asked), now);
}
