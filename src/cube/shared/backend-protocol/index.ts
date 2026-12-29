/**
 * What the cube's page and its Worker say to each other: the requests, the
 * messages over the socket and the entries of the ledger, each as the schema
 * both sides read it by. What the entries come to is `entities/ledger`'s.
 */

export { base64url, base64urlBytes, digest, random32 } from './base64url';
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
  pointsIn,
  type Stroke,
<<<<<<< HEAD
  strokesSchema,
=======
  STROKES,
  type Tended,
>>>>>>> origin/main
} from './drawing';
export {
  type CarriedPen,
  doerOf,
  entriesSchema,
  type Entry,
  entrySchema,
  isOfScores,
  type Ledger,
  LEDGER_PATH,
  type Matchbox,
  MATCHBOX_HOLDS,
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
  type Being,
  BEING_STATES,
  beingSchema,
  type Body,
  CLEANS_FOR,
  type Filming,
  filmingSchema,
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  type Location,
  locationSchema,
  type Movement,
  movementSchema,
  POSES_FOR,
  type Presence,
  PRESENCE_SOCKET,
  presenceSchema,
  type Pushed,
  ROOM_KEY,
  SCREAM_CARRIES,
  wayThroughSchema,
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
  type Seated,
  seatedSchema,
  type Seating,
  seatingSchema,
} from './seat';
export { shownId } from './shown-id';
export {
  bytes32Schema,
  forgetRequestSchema,
  GOOGLE_CLIENT_ID,
  GOOGLE_PATH,
  googleGrantSchema,
  googleRequestSchema,
  type Refusal,
  REFUSALS,
  refusalSchema,
  sessionRequestSchema,
  sessionSchema,
  SIGNED_IN_PATH,
} from './wire';
export {
  type Asked,
  type Command,
  commandSchema,
  type Death,
  deathSchema,
  type Denial,
  type Gift,
  type LastPlace,
  lastPlaceSchema,
  type Leaving,
  MATCH_BURNS_FOR,
  type News,
  newsSchema,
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

/** The world this page is built for. */
export const PAGE_WORLD = worldOf(CUBE_BACKEND);
