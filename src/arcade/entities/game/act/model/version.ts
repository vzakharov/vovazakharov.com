/**
 * The version of the language games are written in, which is what tells whoever
 * kept a sentence, or what a machine holds, whether that is still so.
 *
 * - `minor` grows when every sentence said before still gives the same game to
 *   the bit, whatever else changed: there are new words; or a machine comes to
 *   hold another game, by other odds or another critic, or to say other words
 *   of the same one.
 * - `major` grows, and `minor` begins again at 0, when a sentence said before
 *   plays otherwise or cannot be read.
 *
 * `version.test.ts` tells whether the sentences ask for either.
 */
export const LANGUAGE_VERSION = { major: 1, minor: 1 };
