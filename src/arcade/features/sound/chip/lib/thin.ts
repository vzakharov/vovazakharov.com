/**
 * How many times finer than what is heard a wave is worked out, so that what
 * its corners fold back is too quiet to hear.
 */
export const FINER = 4;

const REACH = 16;

/** A low pass at the edge of what is heard, its weights adding up to 1. */
const KERNEL = ((): Float64Array => {
  const raw = Float64Array.from({ length: 2 * REACH + 1 }, (_, n) => {
    const reach = (Math.PI * (n - REACH)) / (REACH + 1);
    const window = 0.42 + 0.5 * Math.cos(reach) + 0.08 * Math.cos(2 * reach);
    const at = (0.9 * Math.PI * (n - REACH)) / FINER;
    return window * (at === 0 ? 1 : Math.sin(at) / at);
  });
  const all = raw.reduce((sum, weight) => sum + weight, 0);
  return raw.map((weight) => weight / all);
})();

/** `fine` at a rate `FINER` times lower. */
export function thinned(fine: Float32Array): Float32Array<ArrayBuffer> {
  const thin = new Float32Array(Math.ceil(fine.length / FINER));
  for (let i = 0; i < thin.length; i += 1) {
    let sum = 0;
    for (const [n, weight] of KERNEL.entries()) {
      sum += weight * (fine[i * FINER + n - REACH] ?? 0);
    }
    thin[i] = sum;
  }
  return thin;
}
