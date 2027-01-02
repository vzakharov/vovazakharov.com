import {
  type Asked,
  base64url,
  base64urlBytes,
  CUBE_BACKEND,
  type Denial,
} from '@/cube/shared/backend-protocol';

/** The worker that shows a push, one of the site's public files, told which world to report that to. */
const WORKER = `/cube-push.js?${new URLSearchParams({ world: CUBE_BACKEND })}`;
/** The pages it is for: one outside them waits for `serviceWorker.ready` for ever. */
const SCOPE = '/cube';

/** Has the world told of this browser; it rejects while the world is out of reach. */
type Ask = (
  command: Extract<Asked, { do: 'notify' }>,
) => Promise<Denial | null>;

/** Why a browser is not pushed to: `blocked` by its player or by itself, the world `away`, or what the world says against it. */
export type Unpushed = Denial | 'away' | 'blocked';

/** Whether this browser takes pushes at all: an iPhone's does only from the home screen. */
const canPush = (): boolean =>
  'serviceWorker' in navigator &&
  'PushManager' in globalThis &&
  'Notification' in globalThis;

/** The way to push to this browser; null while there is none. */
async function subscribed(): Promise<PushSubscription | null> {
  if (!canPush()) return null;
  const worker = await navigator.serviceWorker.getRegistration(SCOPE);
  return (await worker?.pushManager.getSubscription()) ?? null;
}

/** Whether there is any use in asking the player if they want pushes here: they have none yet, and may. */
export const isOfferable = async (): Promise<boolean> =>
  canPush() &&
  Notification.permission !== 'denied' &&
  (await subscribed()) === null;

/** Whether `subscription` takes what the world signs by `key`, and not by one it had before. */
function isBy({ options }: PushSubscription, key: string): boolean {
  const { applicationServerKey } = options;
  return (
    applicationServerKey !== null &&
    base64url(new Uint8Array(applicationServerKey)) === key
  );
}

/** The way to push to this browser with what is signed by `key`, a new one where the one it has is by another. */
async function subscribe(key: string): Promise<PushSubscription> {
  const { serviceWorker } = navigator;
  await serviceWorker.register(WORKER, { scope: SCOPE });
  const { pushManager } = await serviceWorker.ready;
  const had = await pushManager.getSubscription();
  if (had !== null) {
    if (isBy(had, key)) return had;
    await had.unsubscribe();
  }
  return pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: base64urlBytes(key),
  });
}

/** Tells the world of `subscription`, and gives it up where the world will have none of it. */
async function register(
  subscription: PushSubscription,
  ask: Ask,
): Promise<Unpushed | null> {
  const { endpoint } = subscription;
  const denied = await ask({ do: 'notify', endpoint, isWanted: true }).catch(
    () => 'away' as const,
  );
  if (denied !== null) await subscription.unsubscribe();
  return denied;
}

/**
 * Has this browser pushed to with what is signed by `key`, and answers why it
 * is not. Call it from the click that asks: browsers want one.
 */
export async function turnOn(key: string, ask: Ask): Promise<Unpushed | null> {
  if ((await Notification.requestPermission()) !== 'granted') return 'blocked';
  try {
    return await register(await subscribe(key), ask);
  } catch (error) {
    // Allowed to, a browser may still have no push service to go through.
    reportError(error);
    return 'no-push-service';
  }
}

/**
 * Has a browser that is pushed to stay so, which its player's every visit asks
 * again: the world may have a new `key`, or have been told of another player.
 */
export async function keepOn(key: string, ask: Ask): Promise<void> {
  if ((await subscribed()) === null) return;
  const { endpoint } = await subscribe(key);
  await ask({ do: 'notify', endpoint, isWanted: true });
}

/** Has this browser pushed to no more, and the world told where `ask` is given. */
export async function turnOff(ask?: Ask): Promise<void> {
  const subscription = await subscribed();
  if (subscription === null) return;
  const { endpoint } = subscription;
  // Where the world does not hear, its next push finds nobody there.
  await ask?.({ do: 'notify', endpoint, isWanted: false }).catch(reportError);
  await subscription.unsubscribe();
}
