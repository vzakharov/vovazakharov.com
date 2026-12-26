const HEADER = 44;

/** `channels`, each on [-1, 1] and as long as the first, as a sixteen-bit WAV file's bytes. */
export function wavOf(
  channels: readonly Float32Array[],
  sampleRate: number,
): Buffer {
  const frame = channels.length * 2;
  const size = (channels[0]?.length ?? 0) * frame;
  const file = Buffer.alloc(HEADER + size);
  file.write('RIFF', 0, 'latin1');
  file.writeUInt32LE(HEADER - 8 + size, 4);
  file.write('WAVEfmt ', 8, 'latin1');
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(channels.length, 22);
  file.writeUInt32LE(sampleRate, 24);
  file.writeUInt32LE(sampleRate * frame, 28);
  file.writeUInt16LE(frame, 32);
  file.writeUInt16LE(16, 34);
  file.write('data', 36, 'latin1');
  file.writeUInt32LE(size, 40);
  for (const [c, samples] of channels.entries()) {
    for (const [n, sample] of samples.entries()) {
      const whole = Math.round(Math.max(-1, Math.min(1, sample)) * 32_767);
      file.writeInt16LE(whole, HEADER + n * frame + c * 2);
    }
  }
  return file;
}
