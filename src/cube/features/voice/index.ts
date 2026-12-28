<<<<<<< HEAD
/**
 * Everyone heard to speak in the cube: the visitor's wordless sounds, the
 * building's announcements, callers on a telephone, a mannequin's screams. How
 * words become sound is `speech`'s.
 */

export { callFor, calling } from './model/call';
export { mannequinCries } from './model/cries';
export { lineFor } from './model/line-for';
export type { Moment } from './model/script';
export { utter } from './model/utter';
export { type Speaker, voiceOf } from './model/voice';
export { wavOf } from './model/wav';
=======
export { mannequinCries } from './cries';
export { lineFor } from './lines';
export { type Moment, type Speaker, utter, voiceOf, wavOf } from './speaking';
export { callFor, calling } from './telephone';
>>>>>>> origin/main
