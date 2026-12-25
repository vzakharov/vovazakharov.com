/** A place that rings about `hz`, `wide` hertz broad, and goes on ringing as it is moved. */
export function throat(
  wide: number,
  rate: number,
): (sample: number, hz: number) => number {
  const keeps = Math.exp((-Math.PI * wide) / rate);
  let [y1, y2] = [0, 0];
  let [tuned, turns] = [0, 0];
  return (sample, hz) => {
    if (hz !== tuned) {
      tuned = hz;
      turns =
        2 * keeps * Math.cos((2 * Math.PI * Math.min(hz, rate * 0.48)) / rate);
    }
    const y = (1 - keeps) * 2 * sample + turns * y1 - keeps * keeps * y2;
    y2 = y1;
    y1 = y;
    return y;
  };
}
