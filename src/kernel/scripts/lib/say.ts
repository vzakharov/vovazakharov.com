/** Prints `line` on the standard output, on a line of its own. */
export const say = (line: string): void => {
  process.stdout.write(`${line}\n`);
};
