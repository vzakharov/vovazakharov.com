import type { Mark } from '@/board/features/filing/index.no-browser';

/**
 * The items of one board a branch left marked as new beside marks of its own:
 * `before` is the board at the branch's merge base, `after` as it stands. An
 * item the branch rewrote moves its `updated`, so its mark counts as the
 * branch's. A branch that marks nothing leaves the board's news as it is.
 */
export function leftoverMarks(
  before: readonly Mark[],
  after: readonly Mark[],
): string[] {
  const marked = new Map(
    before
      .filter(({ fresh }) => fresh === true)
      .map(({ id, updated: [at] }) => [id, at]),
  );
  const fresh = after.filter((mark) => mark.fresh === true);
  const leftover = fresh.filter(
    ({ id, updated: [at] }) => marked.get(id) === at,
  );
  return leftover.length === fresh.length ? [] : leftover.map(({ id }) => id);
}
