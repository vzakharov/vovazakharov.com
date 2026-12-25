/** Where the address is left for the page that is loaded in this one's place. */
const PLACE = 'arcade/anew';

/** The hash this page was loaded anew for. */
let loadedFor: string | null = null;

function taken(): string | null {
  try {
    const { sessionStorage } = globalThis;
    const left = sessionStorage.getItem(PLACE);
    sessionStorage.removeItem(PLACE);
    return left;
  } catch {
    // Storage refused: this page passes for one that was not loaded anew.
    return null;
  }
}

/** Whether `loadAnew` is what brought this page here, for the sentence at `hash`. */
export function isAnewFor(hash: string): boolean {
  loadedFor ??= taken();
  return loadedFor === hash;
}

function leaveFor(hash: string): void {
  try {
    globalThis.sessionStorage.setItem(PLACE, hash);
  } catch {
    // Storage refused: the page to come offers to be loaded anew once more.
  }
}

/** Loads the page again at the same address, past the copy the browser keeps of it, unless the site gives no answer. */
export function loadAnew(onNoAnswer: () => void): void {
  const { pathname, search, hash } = location;
  fetch(pathname + search, { cache: 'reload' }).then(({ ok }) => {
    if (!ok) {
      onNoAnswer();
      return;
    }
    leaveFor(hash);
    location.reload();
  }, onNoAnswer);
}
