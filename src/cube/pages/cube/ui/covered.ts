/** How many screens are over the whole walk now. */
let covers = 0;

/**
 * Says that a screen is over the walk from edge to edge, hiding it or, as the
 * pause menu does, showing its last frame dimmed, until the answer is called.
 */
export function cover(): () => void {
  covers += 1;
  return () => {
    covers -= 1;
  };
}

/**
 * Whether nothing new of the walk need be seen, and so none of it drawn, nor
 * its canvas resized, which would clear the last frame. The walk itself goes
 * on: its frames keep the world in reach and heard.
 */
export const isCovered = (): boolean => covers > 0;
