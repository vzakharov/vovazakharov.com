import {
  type Drawing,
  drawingPathOf,
  entriesSchema,
  type Entry,
  LEDGER_PATH,
  strokesSchema,
} from '@/cube/shared/backend-protocol';

/** What the server at `backend` answers anybody at `path`; throws where it does not. */
async function told(backend: string, path: string): Promise<unknown> {
  const answer = await fetch(`${backend}${path}`);
  if (!answer.ok) throw new Error(`${path} answered ${String(answer.status)}`);
  return answer.json();
}

/** The whole ledger of the server at `backend`. */
export const entriesTold = async (backend: string): Promise<Entry[]> =>
  entriesSchema.parse(await told(backend, LEDGER_PATH));

/** What the server at `backend` shows in the restroom of key `room`; throws where that is nothing. */
export const shownIn = async (
  backend: string,
  room: string,
): Promise<Drawing> =>
  strokesSchema.parse(await told(backend, drawingPathOf(room)));
