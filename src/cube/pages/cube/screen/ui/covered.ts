/** How many screens hide the whole walk now. */
let covers = 0;

/** Says that the walk is hidden from edge to edge, until the answer is called. */
export function cover(): () => void {
  covers += 1;
  return () => {
    covers -= 1;
  };
}

/** Whether nothing of the walk is seen, and so none of it need be drawn. */
export const isCovered = (): boolean => covers > 0;
