/** One sample in, and what comes of it. */
type Filter = (sample: number) => number;

type Weights = readonly [number, number, number, number, number, number];

function biquad([b0, b1, b2, a0, a1, a2]: Weights): Filter {
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return (x) => {
    const full = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    // Numbers next to nothing take a processor many times as long as any other.
    const y = Math.abs(full) < 1e-15 ? 0 : full;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

/** The cosine of a tuning, and how wide it is about it. */
function tuned(hz: number, q: number, rate: number) {
  const angle = (2 * Math.PI * Math.min(hz, rate * 0.45)) / rate;
  return { cos: Math.cos(angle), wide: Math.sin(angle) / (2 * q) };
}

export function lowpass(hz: number, q: number, rate: number): Filter {
  const { cos, wide } = tuned(hz, q, rate);
  const half = (1 - cos) / 2;
  return biquad([half, 1 - cos, half, 1 + wide, -2 * cos, 1 - wide]);
}

export function highpass(hz: number, q: number, rate: number): Filter {
  const { cos, wide } = tuned(hz, q, rate);
  const half = (1 + cos) / 2;
  return biquad([half, -1 - cos, half, 1 + wide, -2 * cos, 1 - wide]);
}

/** Lifts what is about `hz` by `gain` decibels and leaves the rest. */
export function peaking(
  hz: number,
  q: number,
  gain: number,
  rate: number,
): Filter {
  const { cos, wide } = tuned(hz, q, rate);
  const lift = 10 ** (gain / 40);
  return biquad([
    1 + wide * lift,
    -2 * cos,
    1 - wide * lift,
    1 + wide / lift,
    -2 * cos,
    1 - wide / lift,
  ]);
}
