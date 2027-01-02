/**
 * The version of the language games are written in, which is what tells whoever
 * kept a sentence, or what a machine holds, whether that is still so.
 *
 * - `major` grows, and `minor` begins again at 0, when a sentence said before
 *   says another game, or none. Tables of scores are kept by it, so each starts
 *   afresh.
 * - `minor` grows when every sentence still says the game it did, and there are
 *   new words; or a game goes otherwise, by hunters that got smarter; or a
 *   machine comes to hold another, by other odds or another critic.
 *
 * Either has every browser look for its machines' games again. What a machine's
 * card says asks for neither: it is written anew on each visit.
 *
 * `version.test.ts` in `entities/game` tells whether the sentences ask for either.
 */
export const LANGUAGE_VERSION = { major: 1, minor: 2 };
