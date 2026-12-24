export const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

export const clamp01 = (t: number): number => clamp(t, 0, 1);

/** How far `t` is from `from` to `to`, held to `[0, 1]`. */
export const ramp = (t: number, from: number, to: number): number =>
  clamp01((t - from) / (to - from));

/** `t` of `[0, 1]` eased in and out. */
export const smooth = (t: number): number => {
  const held = clamp01(t);
  return held * held * (3 - 2 * held);
};

export const lerp = (a: number, b: number, share: number): number =>
  a + (b - a) * share;

/** WGSL's `smoothstep`, its arguments in WGSL's order. */
export const smoothstep = (from: number, to: number, x: number): number =>
  smooth(ramp(x, from, to));
