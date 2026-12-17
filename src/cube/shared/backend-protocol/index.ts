export { base64url, base64urlBytes } from './base64url';
export {
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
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

/** The cube's Worker: the deploy's, or wrangler dev on this machine. */
export const CUBE_BACKEND =
  process.env.NEXT_PUBLIC_CUBE_BACKEND ?? 'http://localhost:8787';
