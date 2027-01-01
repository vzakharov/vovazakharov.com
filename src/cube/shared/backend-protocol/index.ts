/**
 * What the cube's page and its Worker say to each other, as the schemas both
 * read it by, and the limits and amounts both hold to. What the ledger's
 * entries come to is `entities/ledger`'s.
 */

export { base64url, base64urlBytes, digest, random32 } from './base64url';
export {
  type Claim,
  type Claimable,
  claimableSchema,
  claimIn,
  claimOf,
  claimPathOf,
  claimText,
  type Cubon,
  CUBON_PATH,
  cubonIdSchema,
  type Shared,
  type Taken,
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
  strokesSchema,
  type Tended,
} from './drawing';
export {
  type CarriedPen,
  type CarriedSheet,
  doerOf,
  entriesSchema,
  type Entry,
  entrySchema,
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
  type Being,
  BEING_STATES,
  beingSchema,
  type Body,
  CLEANS_FOR,
  type Filming,
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  floorOfRoom,
  type Location,
  locationSchema,
  type Movement,
  movementSchema,
  POSES_FOR,
  type Presence,
  PRESENCE_SOCKET,
  type Pushed,
  roomKeySchema,
  SCREAM_CARRIES,
  SOCKET_LIMITS,
  wayThroughSchema,
} from './presence';
export {
  ARCADE_KEY,
  type AtMachine,
  type Coin,
  machineIn,
  MOST_AT_ONCE,
  type Pressed,
  roomOfMachine,
  type Seated,
  seatedSchema,
  type Seating,
  seatingSchema,
} from './seat';
export { initialsOf, shownId, syllablesOf } from './shown-id';
export {
  type Heard,
  heardSchema,
  type Said,
  saidSchema,
  type Shown,
} from './socket';
export {
  type Audience,
  FRAME_CHARACTERS,
  framesOf,
  type Hearing,
  MOST_FRAMES,
  MOST_HEARD,
  MOST_SIGNS,
  type Sounded,
  TALK,
  type Talked,
  type Talking,
  talkingSchema,
  unsounded,
  type Written,
} from './talk';
export {
  bytes32Schema,
  type Erasure,
  erasureSchema,
  FORGET_PATH,
  forgetRequestSchema,
  GOOGLE_CLIENT_ID,
  GOOGLE_PATH,
  googleGrantSchema,
  googleRequestSchema,
  type Refusal,
  REFUSALS,
  refusalSchema,
  SESSION_PATH,
  sessionRequestSchema,
  sessionSchema,
  SIGNED_IN_PATH,
} from './wire';
export {
  type Asked,
  type Command,
  commandSchema,
  DAILY_GIFT,
  type Death,
  deathSchema,
  type Denial,
  FIRST_GIFT,
  type Gift,
  GIFT_DAYS,
  GIFTED_TO,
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

/** The Worker that holds `world`, one of the names `worldOf` answers with. */
export const backendOf = (world: string): string => {
  if (world === 'live') return LIVE_BACKEND;
  const slot = LIVE_BACKEND.replace('cube-backend', `cube-backend-${world}`);
  if (!PREVIEW_BACKEND.test(slot)) throw new Error(`No world “${world}”`);
  return slot;
};

/** The world this page is built for. */
export const PAGE_WORLD = worldOf(CUBE_BACKEND);
