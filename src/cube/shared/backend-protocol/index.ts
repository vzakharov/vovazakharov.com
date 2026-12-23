export { base64url, base64urlBytes } from './base64url';
export {
  BEING,
  type Being,
  BEING_STATES,
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  LOCATION,
  type Location,
  MOVEMENT,
  type Movement,
  PRESENCE,
  type Presence,
  PRESENCE_SOCKET,
} from './presence';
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
  type Carried,
  CARRIED_ITEM,
  CHANGE,
  type Change,
  COMMAND,
  type Command,
  DEATH,
  type Death,
  type Denial,
  DENIALS,
  ITEMS,
  LEDGER,
  type Ledger,
  MATCHES,
  MOUNT,
  NEWS,
  type News,
  PURSE,
  type Purse,
} from './world';

/** The cube's Worker: the deploy's, or wrangler dev on this machine. */
export const CUBE_BACKEND =
  process.env.NEXT_PUBLIC_CUBE_BACKEND ?? 'http://localhost:8787';
