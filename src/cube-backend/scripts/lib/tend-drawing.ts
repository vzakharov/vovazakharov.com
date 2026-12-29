import { z } from 'zod';

import {
  DRAWING_PATH,
  ENTRIES,
  type Entry,
  LEDGER_PATH,
  ROOM_KEY,
  STROKES,
} from '@/cube/shared/backend-protocol';

import { signedTending, type Tending } from '@/cube-backend/shared/tending';

/** The fate each ask that is of one gives a drawing. */
const FATED = { hide: 'hidden', 'let-be': null } as const;

/** Text somebody may have left empty. */
const TYPED = z
  .string()
  .optional()
  .transform((text) => (text === '' ? undefined : text));

/** One thing asked for, as text from outside: `strokes` are their JSON, `pinnedAt` the moment the ledger's receipt gives. */
const ASKED_FOR = z.object({
  room: ROOM_KEY,
  ask: z.string().pipe(z.enum(['hide', 'let-be', 'redraw', 'undo-redraw'])),
  pinnedAt: TYPED,
  strokes: TYPED,
});

type AskedFor = z.input<typeof ASKED_FOR>;

/** What to sign for what is `asked`, by how `entries` have the drawing now; throws where it cannot be done. */
export function tendingFor(
  entries: readonly Entry[],
  asked: AskedFor,
): Tending {
  const { room, ask, pinnedAt, strokes } = ASKED_FOR.parse(asked);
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
    return { ...named, strokes: STROKES.parse(JSON.parse(strokes)) };
  }
  if (strokes !== undefined) {
    throw new Error(`There are strokes to redraw it with, and “${ask}”`);
  }
  if (ask === 'undo-redraw') return { ...named, strokes: null };
  return { ...named, fate: FATED[ask] };
}

/** What the server at `backend` answers anybody at `path`; throws where it does not. */
export async function told(backend: string, path: string): Promise<unknown> {
  const answer = await fetch(`${backend}${path}`);
  if (!answer.ok) throw new Error(`${path} answered ${answer.status}`);
  return answer.json();
}

/** Has the server at `backend` do `tending`, signed at `now` under its `secret`; throws of anything short of done. */
export async function sent(
  backend: string,
  secret: string,
  tending: Tending,
  now: Date,
): Promise<void> {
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
