/** The cube's Worker: the deploy's, or wrangler dev on this machine. */
export const CUBE_BACKEND =
  process.env.NEXT_PUBLIC_CUBE_BACKEND ?? 'http://localhost:8787';

/** The Worker holding the world players keep; `deploy.yml` fails a live build made for any other. */
const LIVE_BACKEND = 'https://cube-backend.vzakharov-c7b.workers.dev';

/** The Worker of a preview slot, by the name its environment has in `wrangler.jsonc`. */
const PREVIEW_BACKEND =
  /^https:\/\/cube-backend-(preview\d*)\.vzakharov-c7b\.workers\.dev$/;

/**
 * The name of the world `backend` holds: `live`, a preview slot's `preview`,
 * `preview2` and so on, or `local` for any other, as wrangler dev's is.
 */
export const worldOf = (backend: string): string =>
  backend === LIVE_BACKEND
    ? 'live'
    : (PREVIEW_BACKEND.exec(backend)?.[1] ?? 'local');

/** The Worker that holds `world`, one of the names `worldOf` answers with. */
export const backendOf = (world: string): string => {
  if (world === 'live') return LIVE_BACKEND;
  const slot = LIVE_BACKEND.replace('cube-backend', `cube-backend-${world}`);
  if (!PREVIEW_BACKEND.test(slot)) throw new Error(`No world “${world}”`);
  return slot;
};

/** The world this page is built for. */
export const PAGE_WORLD = worldOf(CUBE_BACKEND);
