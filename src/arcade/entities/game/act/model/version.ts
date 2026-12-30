/**
 * The version of the language games are written in, which is what tells whoever
 * kept a sentence, or what a machine holds, whether that is still so.
 *
 * - `minor` grows when every sentence said before still gives the same game to
 *   the bit, whatever else changed: there are new words; or a machine comes to
 *   hold another game, by other odds or another critic.
 * - `major` grows, and `minor` begins again at 0, when a sentence said before
 *   plays otherwise or cannot be read.
 *
 * Either has every browser look for its machines' games again. What a machine's
 * card says asks for neither: it is written anew on each visit.
 *
 * `version.test.ts` tells whether the sentences ask for either.
 */
export const LANGUAGE_VERSION = { major: 1, minor: 1 };
