/** From this floor down, the run's key is told `FOR` seconds a visit. */
const FROM = 3;
const FOR = 6;

/**
 * Whether this frame, `seconds` long, tells of the run's key: on floor `n`,
 * until it is held or has been told long enough.
 */
export function runTold(): (
  n: number,
  held: boolean,
  seconds: number,
) => boolean {
  let told = 0;
  return (n, held, seconds) => {
    const tells = n >= FROM && !held && told < FOR;
    if (tells) told += seconds;
    return tells;
  };
}
