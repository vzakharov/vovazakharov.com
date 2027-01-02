/** SHA-256 in plain script, for where a browser has none to give. */

const WORD = 2 ** 32;
/** A block's bytes, the rounds each goes through, and the bytes its message's length takes. */
const BLOCK = 64;
const ROUNDS = 64;
const LENGTH = 8;

function primes(count: number): number[] {
  const found: number[] = [];
  for (let one = 2; found.length < count; one += 1)
    if (found.every((prime) => one % prime !== 0)) found.push(one);
  return found;
}

/** The first 32 bits of the fraction of each of `roots`. */
const fractions = (roots: readonly number[]): Uint32Array<ArrayBuffer> =>
  Uint32Array.from(roots, (root) => Math.floor((root % 1) * WORD));

const PRIMES = primes(ROUNDS);
const K = fractions(PRIMES.map((prime) => Math.cbrt(prime)));
const START = fractions(PRIMES.slice(0, 8).map((prime) => Math.sqrt(prime)));

/** The xor of `word` with its bits turned right by each of `turns`. */
const rightTurned = (word: number, ...turns: readonly number[]): number =>
  turns.reduce((all, by) => all ^ ((word >>> by) | (word << (32 - by))), 0);

/** `bytes` as whole blocks: a one bit after them, and their length in bits at the end. */
function padded(bytes: Uint8Array): DataView {
  const blocks = Math.ceil((bytes.length + 1 + LENGTH) / BLOCK);
  const whole = new Uint8Array(blocks * BLOCK);
  whole.set(bytes);
  whole[bytes.length] = 0x80;
  const view = new DataView(whole.buffer);
  view.setBigUint64(whole.length - LENGTH, BigInt(bytes.length) * 8n);
  return view;
}

/** What is made of `state` by the block of `message` at `from`. */
function mixed(
  state: Uint32Array,
  message: DataView,
  from: number,
): Uint32Array<ArrayBuffer> {
  const words = new Uint32Array(ROUNDS);
  const word = (at: number): number => words[at] ?? 0;
  for (let at = 0; at < ROUNDS; at += 1)
    words[at] =
      at < 16
        ? message.getUint32(from + 4 * at)
        : word(at - 16) +
          (rightTurned(word(at - 15), 7, 18) ^ (word(at - 15) >>> 3)) +
          word(at - 7) +
          (rightTurned(word(at - 2), 17, 19) ^ (word(at - 2) >>> 10));
  let [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0] = state;
  for (const [at, k] of K.entries()) {
    const one =
      h + rightTurned(e, 6, 11, 25) + ((e & f) ^ (~e & g)) + k + word(at);
    const two = rightTurned(a, 2, 13, 22) + ((a & b) ^ (a & c) ^ (b & c));
    [h, g, f, e] = [g, f, e, (d + one) >>> 0];
    [d, c, b, a] = [c, b, a, (one + two) >>> 0];
  }
  const after = [a, b, c, d, e, f, g, h];
  return Uint32Array.from(state, (was, at) => was + (after[at] ?? 0));
}

/** SHA-256 of `bytes`. */
export function sha256(bytes: Uint8Array): ArrayBuffer {
  const message = padded(bytes);
  let state = START;
  for (let from = 0; from < message.byteLength; from += BLOCK)
    state = mixed(state, message, from);
  const digest = new DataView(new ArrayBuffer(4 * state.length));
  for (const [at, word] of state.entries()) digest.setUint32(4 * at, word);
  return digest.buffer;
}
