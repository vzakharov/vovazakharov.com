/**
 * What the cube's page and its Worker say to each other: the requests, the
 * messages over the socket and the entries of the ledger, each as the schema
 * both sides read it by. What the entries come to is `entities/ledger`'s.
 */

export { base64url, base64urlBytes, digest, random32 } from './base64url';
export {
  type Claim,
  CLAIMABLE,
  type Claimable,
  claimIn,
  claimOf,
  claimPathOf,
  claimText,
  type Cubon,
  CUBON_ID,
  CUBON_PATH,
  type Shared,
} from './cubon';
export {
  type Drawing,
  DRAWING_PATH,
  drawingPathOf,
  drawingRoomOf,
  FATES,
  type Inked,
  JOTTED_ON,
  MOST_JOTTED,
  PEN_KINDS,
  type PenKind,
  PIN_LICENCE,
  pointsIn,
  type Stroke,
  STROKES,
  type Tended,
} from './drawing';
export {
  type CarriedPen,
  type CarriedSheet,
  doerOf,
  ENTRIES,
  ENTRY,
  type Entry,
  type Hung,
  isOfScores,
  type Ledger,
  LEDGER_PATH,
  type Matchbox,
  MATCHBOX_HOLDS,
  NOBODYS_ID,
  overlaid,
  type Payable,
  POCKET_PREFIX,
  pocketOwnerOf,
  type Receipt,
  type Recorded,
  SCORE_PRICE,
  type ScoredAt,
  SCORES_PREFIX,
  scoresAt,
  type Sheet,
  type Sold,
  thingOf,
  type ToldGame,
  type WithSold,
  type Writing,
} from './ledger';
export {
  type Badged,
  BEING,
  type Being,
  BEING_STATES,
  type Body,
  CLEANS_FOR,
  FILMING,
  type Filming,
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  LOCATION,
  type Location,
  MOVEMENT,
  type Movement,
  POSES_FOR,
  PRESENCE,
  type Presence,
  PRESENCE_SOCKET,
  type Pushed,
  ROOM_KEY,
  SCREAM_CARRIES,
  WAY_THROUGH,
} from './presence';
export {
  ARCADE_KEY,
  type AtMachine,
  type Coin,
  LONGEST_PLAY,
  machineIn,
  MOST_AT_ONCE,
  type Pressed,
  roomOfMachine,
  SEATED,
  type Seated,
  SEATING,
  type Seating,
} from './seat';
export { shownId } from './shown-id';
export {
  BYTES_32,
  FORGET_REQUEST,
  GOOGLE_CLIENT_ID,
  GOOGLE_GRANT,
  GOOGLE_PATH,
  GOOGLE_REQUEST,
  REFUSAL,
  type Refusal,
  REFUSALS,
  SESSION,
  SESSION_REQUEST,
  SIGNED_IN_PATH,
} from './wire';
export {
  type Asked,
  COMMAND,
  type Command,
  DEATH,
  type Death,
  type Denial,
  type Gift,
  LAST_PLACE,
  type LastPlace,
  type Leaving,
  MATCH_BURNS_FOR,
  NEWS,
  type News,
  type Owed,
  type Priced,
  RESET_PATH,
  type Tax,
  TAX_WAITS,
  type Taxed,
  type WithDeath,
} from './world';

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
