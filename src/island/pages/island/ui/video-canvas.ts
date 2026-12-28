/**
 * Isolate WebRTC's video converter from the WebGPU swap chain. On the Linux
 * NVIDIA VM, direct capture lost the GPU device converting to video planes.
 * Two readbacks bound the backlog. A late frame must never rewind the game.
 */
export function videoCanvas(
  source: HTMLCanvasElement,
  fail: (reason: string) => void,
  native?: WebSocket,
) {
  const gpu = source.getContext('webgpu');
  const config = gpu?.getConfiguration();
  if (!gpu || !config) throw new Error('No game canvas');
  const { device, format } = config;
  gpu.configure({
    ...config,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  });
  if (native) native.send(format === 'bgra8unorm' ? 'bgra' : 'rgba');
  const canvas = document.createElement('canvas');
  const { width, height } = source;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', {
    alpha: false,
    willReadFrequently: true,
  });
  if (!ctx) throw new Error('No video canvas');
  const pixels = ctx.createImageData(width, height);
  const bytesPerRow = width * 4;
  if (bytesPerRow % 256 !== 0) throw new Error('Unaligned stream resolution');
  const buffers = [0, 1].map(() =>
    device.createBuffer({
      size: bytesPerRow * height,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    }),
  );
  let live = true;
  let captured = 0;
  let inFlight = 0;
  const acknowledge = (e: MessageEvent<unknown>) => {
    if (e.data === 'ack') inFlight = Math.max(0, inFlight - 1);
  };
  native?.addEventListener('message', acknowledge);
  let frame = 0;
  let shown = 0;
  return {
    canvas,
    count: () => captured,
    available: () =>
      live && inFlight < 2 && buffers.some((b) => b.mapState === 'unmapped'),
    copy() {
      if (native && (inFlight >= 2 || native.readyState !== WebSocket.OPEN))
        return;
      const buffer = buffers.find((b) => b.mapState === 'unmapped');
      if (!live || !buffer) return;
      const id = ++frame;
      const encoder = device.createCommandEncoder();
      encoder.copyTextureToBuffer(
        { texture: gpu.getCurrentTexture() },
        { buffer, bytesPerRow },
        { width, height },
      );
      device.queue.submit([encoder.finish()]);
      buffer
        .mapAsync(GPUMapMode.READ)
        .then(() => {
          if (!live) return;
          if (id > shown) {
            shown = id;
            const bytes = new Uint8Array(buffer.getMappedRange());
            if (native) {
              if (inFlight < 2 && native.readyState === WebSocket.OPEN) {
                native.send(bytes);
                inFlight++;
                captured++;
              }
              buffer.unmap();
              return;
            }
            const rgba = pixels.data;
            if (format === 'bgra8unorm') {
              for (let offset = 0; offset < bytes.length; offset += 4) {
                rgba[offset] = bytes[offset + 2] ?? 0;
                rgba[offset + 1] = bytes[offset + 1] ?? 0;
                rgba[offset + 2] = bytes[offset] ?? 0;
                rgba[offset + 3] = 255;
              }
            } else rgba.set(bytes);
            ctx.putImageData(pixels, 0, 0);
            captured++;
          }
          buffer.unmap();
        })
        .catch(() => {
          if (live) fail('Could not read the game frame.');
        });
    },
    dispose() {
      live = false;
      native?.removeEventListener('message', acknowledge);
      for (const buffer of buffers) buffer.destroy();
    },
  };
}
