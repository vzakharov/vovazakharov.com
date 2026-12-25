export { base64url, base64urlBytes } from './base64url';
export {
  ENTRIES,
  ENTRY,
  type Entry,
  type Ledger,
  LEDGER_PATH,
  type Matchbox,
  MATCHBOX_HOLDS,
  overlaid,
  thingOf,
  type Writing,
} from './ledger';
export {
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
  SCREAM_CARRIES,
  WAY_THROUGH,
} from './presence';
export {
  type AtMachine,
  type Coin,
  LONGEST_PLAY,
  MOST_AT_ONCE,
  type Pressed,
  roomOfMachine,
  SEATED,
  type Seated,
  SEATING,
  type Seating,
} from './seat';
export {
  BYTES_32,
  GOOGLE_CLIENT_ID,
  REFUSAL,
  type Refusal,
  REFUSALS,
  SESSION,
  SESSION_REQUEST,
  SIGNED,
} from './wire';
export {
  type Asked,
  COMMAND,
  type Command,
  DEATH,
  type Death,
  type Denial,
  type Gift,
  MATCH_BURNS_FOR,
  NEWS,
  type News,
  type Owed,
  type Priced,
  RESET_PATH,
  TAX_WAITS,
  type Taxed,
  type WithDeath,
} from './world';

/** The cube's Worker: the deploy's, or wrangler dev on this machine. */
export const CUBE_BACKEND =
  process.env.NEXT_PUBLIC_CUBE_BACKEND ?? 'http://localhost:8787';
