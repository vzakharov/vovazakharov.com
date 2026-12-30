/** What a thing rings with when it is struck: its notes in hertz, the seconds each takes to die away in, and how loud. */
export type Rung = ReadonlyArray<{
  hertz: number;
  rings: number;
  force: number;
}>;

/** A thing struck: on what second, how hard, and how many times higher than it is that sounds. */
export type Knock = { lands: number; hard: number; pitched: number };

const TAU = 2 * Math.PI;

/** What is heard of `knocks` on a thing, each dying away like a room does, by 60 dB. */
export function struck(notes: Rung, knocks: readonly Knock[]) {
  const longest = Math.max(...notes.map(({ rings }) => rings));
  let sounding: readonly Knock[] = [];
  return {
    steer: (t: number): void => {
      sounding = knocks.filter(
        ({ lands }) => t >= lands && t < lands + 1.3 * longest,
      );
    },
    at: (t: number): number => {
      let sum = 0;
      for (const { lands, hard, pitched } of sounding) {
        const since = t - lands;
        for (const { hertz, rings, force } of notes) {
          sum +=
            hard *
            force *
            Math.sin(TAU * hertz * pitched * since) *
            Math.exp((-6.9 * since) / rings);
        }
      }
      return sum;
    },
  };
}
