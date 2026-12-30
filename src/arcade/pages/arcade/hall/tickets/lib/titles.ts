import { titleSaid } from '@/arcade/widgets/machine';

/** A title being found, the same promise for as long as the page is open, which is what React's `use` goes by. */
type Finding = { title: Promise<string | null> };

const findings = new Map<string, Finding>();

let last: Finding = { title: Promise.resolve(null) };

/** Finds the title of what `text` says once `before` is found, the page being free to draw in between. */
async function foundAfter(
  before: Finding,
  text: string,
): Promise<string | null> {
  await before.title;
  await new Promise((free) => {
    setTimeout(free);
  });
  return titleSaid(text);
}

/** The title of the game `text` says, null where it says none; found one after another, since each takes a frame or so. */
export function titleOf(text: string): Finding {
  const known = findings.get(text);
  if (known !== undefined) return known;
  last = { title: foundAfter(last, text) };
  findings.set(text, last);
  return last;
}
