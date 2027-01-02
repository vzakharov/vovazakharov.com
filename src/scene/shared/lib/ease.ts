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

/** The `t` of `[0, 1]` that `smooth` eases to `eased`. */
export const unsmooth = (eased: number): number =>
  0.5 - Math.sin(Math.asin(1 - 2 * clamp01(eased)) / 3);

export const lerp = (a: number, b: number, share: number): number =>
  a + (b - a) * share;

/** WGSL's `smoothstep`, its arguments in WGSL's order. */
export const smoothstep = (from: number, to: number, x: number): number =>
  smooth(ramp(x, from, to));

/** From 0 to 1 over `takes` seconds from `from` on, and back to 0 by `to`. */
export const amid = (
  t: number,
  from: number,
  to: number,
  takes = 1.2,
): number =>
  smooth(clamp01((t - from) / takes)) * smooth(clamp01((to - t) / takes));
