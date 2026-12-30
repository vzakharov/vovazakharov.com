/** Posts `token`, signed for the server at `backend`, to `path` of it; throws of anything short of done, in the server's words. */
export async function sent(
  backend: string,
  path: string,
  token: string,
): Promise<void> {
  const answer = await fetch(`${backend}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  if (!answer.ok) throw new Error(`${answer.status}: ${await answer.text()}`);
}
