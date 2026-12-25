export { base64url, base64urlBytes } from './base64url';
export {
    ENTRIES,
    ENTRY, LEDGER_PATH, MATCHBOX_HOLDS,
    overlaid, scoresAt,
    thingOf, type Entry,
    type Ledger, type Matchbox, type Recorded, type Writing
} from './ledger';
export {
    BEING, BEING_STATES, CLEANS_FOR,
    FILMING, FIRST_AUDIBLE_FLOOR,
    FIRST_SHARED_FLOOR,
    LOCATION, MOVEMENT, POSES_FOR,
    PRESENCE, PRESENCE_SOCKET, SCREAM_CARRIES,
    WAY_THROUGH, type Being, type Body, type Filming, type Location, type Movement, type Presence, type Pushed
} from './presence';
export {
    LONGEST_PLAY,
    MOST_AT_ONCE, SEATED, SEATING, roomOfMachine, type AtMachine,
    type Coin, type Pressed, type Seated, type Seating
} from './seat';
export {
    BYTES_32,
    GOOGLE_CLIENT_ID,
    REFUSAL, REFUSALS,
    SESSION,
    SESSION_REQUEST,
    SIGNED, type Refusal
} from './wire';
export {
    COMMAND, DEATH, MATCH_BURNS_FOR,
    NEWS, RESET_PATH,
    TAX_WAITS, type Asked, type Command, type Death,
    type Denial,
    type Gift, type News,
    type Owed,
    type Priced, type Taxed,
    type WithDeath
} from './world';

/** The cube's Worker: the deploy's, or wrangler dev on this machine. */
export const CUBE_BACKEND =
  process.env.NEXT_PUBLIC_CUBE_BACKEND ?? 'http://localhost:8787';
