/** `channels`, a row of samples each, as the browser plays them. */
export function bufferOf(
  context: BaseAudioContext,
  channels: readonly Float32Array[],
  rate: number,
): AudioBuffer {
  const buffer = context.createBuffer(
    channels.length,
    channels[0]?.length ?? 1,
    rate,
  );
  for (const [channel, samples] of channels.entries()) {
    buffer.getChannelData(channel).set(samples);
  }
  return buffer;
}
