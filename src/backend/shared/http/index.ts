/**
 * How a backend answers: what a handler returns goes out as JSON, a refusal as
 * its status and message, and a WebSocket asked for by another site's page is
 * turned away. Who may ask at all is `auth`'s.
 */

export { answering, RefusedError } from './answering';
export { socketRefusal } from './socket-refusal';
export type { WithHeaders } from './with-headers';
