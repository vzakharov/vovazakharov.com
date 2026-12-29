/**
 * The looks the island is drawn in, from plain to real, and the hook that
 * drives its page by hand, the clock stopped, so that every run draws the same
 * frames.
 */

export {
  type InLook,
  isFine,
  type IslandPlayHook,
  type Look,
  LOOKS,
  nextLook,
  PLAY_HOOK,
  PLAY_QUERY,
  THREE_LOOKS,
  type ThreeLook,
} from './play-hook';
