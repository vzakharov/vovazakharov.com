/**
 * @file Shows a push from the cube's world, which itself carries no word of what
 * it is about: a creature a player drew is waking up. The page registers this
 * from `src/cube/features/push`, with the server to tell of what was shown as
 * `?world=`. Served as it is, it can import nothing, so the words and the link
 * are its own; the page's half of the link is `start/lib/woken-link.ts`.
 */

/**
 * A worker's own scope, as far as this one goes: the DOM's types are a page's.
 * @typedef {{ waitUntil: (work: Promise<void>) => void }} Lasting
 * @typedef {Lasting & { notification: Notification }} Clicked
 * @typedef {{ url: string, focus: () => Promise<unknown>, postMessage: (message: string, transfer: Transferable[]) => void }} Tab
 * @typedef {{ matchAll: (which: { type: 'window', includeUncontrolled: boolean }) => Promise<Tab[]>, openWindow: (url: string) => Promise<unknown> }} Tabs
 * @typedef {{
 *   registration: ServiceWorkerRegistration,
 *   clients: Tabs,
 *   skipWaiting: () => Promise<void>,
 *   addEventListener: ((type: 'install' | 'push', hear: (event: Lasting) => void) => void)
 *     & ((type: 'notificationclick', hear: (event: Clicked) => void) => void),
 * }} Scope
 */

const PAGE = '/cube';
const WOKEN = 'woken';

const scope = /** @type {Scope} */ (/** @type {unknown} */ (globalThis));
const world = new URL(globalThis.location.href).searchParams.get('world');

/** Tells the world that this browser has shown its player what it was last sent. */
async function tellShown() {
  const { pushManager } = scope.registration;
  const subscription = await pushManager.getSubscription();
  if (world === null || subscription === null) return;
  const { endpoint } = subscription;
  await fetch(`${world}/shown`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint }),
  });
}

async function show() {
  // First, and always: a browser takes back its leave from a push that shows nothing.
  await scope.registration.showNotification('The Cube', {
    body: 'Something you drew is waking up.',
    tag: WOKEN,
  });
  await tellShown();
}

/** Brings the player to what has woken, in the tab where the cube is open if there is one. */
async function follow() {
  const tabs = await scope.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  });
  const open = tabs.find(({ url }) => new URL(url).pathname === PAGE);
  if (open === undefined) {
    await scope.clients.openWindow(`${PAGE}#${WOKEN}`);
    return;
  }
  await open.focus();
  open.postMessage(WOKEN, []);
}

scope.addEventListener('install', (event) => {
  event.waitUntil(scope.skipWaiting());
});

scope.addEventListener('push', (event) => {
  event.waitUntil(show());
});

scope.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(follow());
});
