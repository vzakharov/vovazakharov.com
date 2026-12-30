import {
  type Drawing,
  drawingPathOf,
  strokesSchema,
} from '@/cube/shared/backend-protocol';

/** What the server at `backend` answers anybody at `path`; throws where it does not. */
export async function told(backend: string, path: string): Promise<unknown> {
  const answer = await fetch(`${backend}${path}`);
  if (!answer.ok) throw new Error(`${path} answered ${String(answer.status)}`);
  return answer.json();
}

/** What the server at `backend` shows in the restroom of key `room`; throws where that is nothing. */
export const shownIn = async (
  backend: string,
  room: string,
): Promise<Drawing> =>
  strokesSchema.parse(await told(backend, drawingPathOf(room)));
