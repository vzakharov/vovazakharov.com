/**
 * Which files each test opened, read off strace's log of a whole test run. The
 * runner gives every test file a process of its own, so what that process and
 * all it started opened is the test's.
 */

/** A log line: the process or thread it is about, and what it did. */
const LINE = /^(\d+) +(.*)$/;
/** A process or a thread started, ending on its number. */
const STARTED = /^(?:<\.{3} )?(?:v?fork|clone3?)\b.* = (\d+)$/;
/** A file opened, ending on its descriptor and, by `-y`, its full path. */
const OPENED = /^(?:<\.{3} )?(?:open|openat2?|creat)\b.* = \d+<(\/[^>]*)>/;

/**
 * The files each of `tests` opened, itself among them, all as full paths. The
 * log is `strace -f -y`'s, line by line, of the runner and every process under
 * it. A test the log shows nothing of is left out.
 */
export async function openedByTest(
  log: AsyncIterable<string>,
  tests: ReadonlySet<string>,
): Promise<Map<string, Set<string>>> {
  const startedBy = new Map<string, string>();
  const opened = new Map<string, Set<string>>();
  let runner: string | undefined;
  for await (const line of log) {
    const [, id, call = ''] = LINE.exec(line) ?? [];
    if (id === undefined) continue;
    runner ??= id;
    const child = STARTED.exec(call)?.[1];
    if (child !== undefined) startedBy.set(child, id);
    const file = OPENED.exec(call)?.[1];
    if (file === undefined) continue;
    const files = opened.get(id) ?? new Set();
    opened.set(id, files.add(file));
  }

  // Only once the log is whole: a process may log before the line that starts it.
  const underRunner = new Map<string, string | undefined>();
  /** The runner's own child that `id` is, or descends from. */
  function childOf(id: string): string | undefined {
    if (underRunner.has(id)) return underRunner.get(id);
    // Settled first, so a number the system handed out twice cannot loop.
    underRunner.set(id, undefined);
    const parent = startedBy.get(id);
    if (parent === undefined) return undefined;
    const child = parent === runner ? id : childOf(parent);
    underRunner.set(id, child);
    return child;
  }

  const byChild = new Map<string, Set<string>>();
  for (const [id, files] of opened) {
    const child = childOf(id);
    if (child === undefined) continue;
    byChild.set(child, (byChild.get(child) ?? new Set()).union(files));
  }

  const byTest = new Map<string, Set<string>>();
  for (const [child, files] of byChild) {
    // A test may open another as data; its own is what its process opens first.
    const test = [...(opened.get(child) ?? []), ...files].find((file) =>
      tests.has(file),
    );
    if (test !== undefined) byTest.set(test, files);
  }
  return byTest;
}
