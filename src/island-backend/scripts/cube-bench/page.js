// Laid into /cube?play ahead of its own scripts: times the scene's pass by the
// GPU's own stamps at each of the poses the server hands out, sends the times
// and a picture of each back, and goes on to the page the server names next.
(() => {
  const { poses, frames, longestMs } = globalThis.__plan;
  const bench = { scene: [], ends: [], errors: [], grab: null, timed: false, info: '' };

  const tell = (path, body) => fetch(path, { method: 'POST', body });
  const say = (what) => tell('/told', JSON.stringify(what));
  addEventListener('error', ({ message }) => bench.errors.push(message));
  addEventListener('unhandledrejection', ({ reason }) => bench.errors.push(String(reason)));

  const request = GPUAdapter.prototype.requestDevice;
  GPUAdapter.prototype.requestDevice = async function (descriptor) {
    const device = await request.call(this, descriptor);
    const { vendor, architecture, device: card, description } = this.info;
    bench.info = [vendor, architecture, card, description].filter(Boolean).join(' ');
    bench.device = device;
    bench.timed = device.features.has('timestamp-query');
    device.addEventListener('uncapturederror', ({ error }) => bench.errors.push(error.message.slice(0, 300)));
    device.lost.then(({ message }) => bench.errors.push(`device lost: ${message}`));
    bench.slots = bench.timed
      ? Array.from({ length: 6 }, () => ({
          querySet: device.createQuerySet({ type: 'timestamp', count: 2 }),
          resolved: device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }),
          read: device.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }),
        }))
      : [];
    return device;
  };

  // The canvas's own texture, readable, for the picture of a frame.
  const configure = GPUCanvasContext.prototype.configure;
  GPUCanvasContext.prototype.configure = function (options) {
    const usage = (options.usage ?? GPUTextureUsage.RENDER_ATTACHMENT) | GPUTextureUsage.COPY_SRC;
    return configure.call(this, { ...options, usage });
  };
  const current = GPUCanvasContext.prototype.getCurrentTexture;
  GPUCanvasContext.prototype.getCurrentTexture = function () {
    bench.canvas = current.call(this);
    return bench.canvas;
  };

  // The scene's pass is the one with three targets and a depth.
  const pending = new WeakMap();
  const begin = GPUCommandEncoder.prototype.beginRenderPass;
  GPUCommandEncoder.prototype.beginRenderPass = function (descriptor) {
    const isScene = descriptor.depthStencilAttachment && [...descriptor.colorAttachments].length === 3;
    const slot = isScene && !pending.has(this) ? bench.slots?.pop() : undefined;
    if (slot === undefined) return begin.call(this, descriptor);
    pending.set(this, slot);
    const { querySet } = slot;
    return begin.call(this, {
      ...descriptor,
      timestampWrites: { querySet, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 },
    });
  };
  const reads = new WeakMap();
  const finish = GPUCommandEncoder.prototype.finish;
  GPUCommandEncoder.prototype.finish = function (...given) {
    const slot = pending.get(this);
    if (slot) {
      this.resolveQuerySet(slot.querySet, 0, 2, slot.resolved, 0);
      this.copyBufferToBuffer(slot.resolved, 0, slot.read, 0, 16);
    }
    const buffer = finish.apply(this, given);
    if (slot) reads.set(buffer, slot);
    return buffer;
  };
  const submit = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (buffers) {
    const list = [...buffers];
    submit.call(this, list);
    for (const buffer of list) {
      const slot = reads.get(buffer);
      if (!slot) continue;
      bench.ends.push(performance.now());
      slot.read.mapAsync(GPUMapMode.READ).then(() => {
        const [from, to] = new BigInt64Array(slot.read.getMappedRange());
        bench.scene.push(Number(to - from) / 1e6);
        slot.read.unmap();
        bench.slots.push(slot);
      });
    }
    if (bench.grab && bench.canvas) {
      const { width, height } = bench.canvas;
      const row = Math.ceil((width * 4) / 256) * 256;
      const read = bench.device.createBuffer({ size: row * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const encoder = bench.device.createCommandEncoder();
      encoder.copyTextureToBuffer({ texture: bench.canvas }, { buffer: read, bytesPerRow: row }, [width, height]);
      submit.call(this, [finish.call(encoder)]);
      const { grab } = bench;
      bench.grab = null;
      read.mapAsync(GPUMapMode.READ).then(() => {
        grab({ width, height, row, format: bench.canvas.format, pixels: read.getMappedRange().slice(0) });
        read.destroy();
      });
    }
  };

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const until = async (isTrue, ms, what) => {
    const from = performance.now();
    while (!isTrue()) {
      if (performance.now() - from > ms) throw new Error(`waited too long for ${what}`);
      await sleep(50);
    }
  };

  const run = async () => {
    await until(() => typeof globalThis.__cubePlay?.ready === 'function', 120_000, 'the page');
    const play = globalThis.__cubePlay;
    await play.ready();
    for (const [index, { n, middle, yaw }] of poses.entries()) {
      const x = BigInt(middle);
      await play.setPose({ n, x, y: x, u: 0.3, v: 0.35, eyeAbove: globalThis.__plan.eye, scale: 1, yaw, elevation: -0.1 });
      await sleep(400);
      bench.scene.length = 0;
      bench.ends.length = 0;
      const from = performance.now();
      while (bench.scene.length < frames && performance.now() - from < longestMs) await sleep(20);
      const scene = bench.scene.slice(0, frames).toSorted((a, b) => a - b);
      const ends = [...bench.ends];
      await say({
        pose: index,
        n,
        yaw,
        scene,
        frame: (ends.at(-1) - ends[0]) / Math.max(1, ends.length - 1),
        size: [bench.canvas?.width ?? 0, bench.canvas?.height ?? 0],
        gpu: bench.info,
        timed: bench.timed,
        errors: bench.errors.splice(0),
      });
      if (globalThis.__plan.pictures) {
        const shot = await Promise.race([new Promise((resolve) => (bench.grab = resolve)), sleep(20_000)]);
        if (shot) {
          const { width, height, row, format, pixels } = shot;
          await tell(`/shot?pose=${index}&width=${width}&height=${height}&row=${row}&format=${format}`, pixels);
        }
      }
    }
  };
  addEventListener('load', () => {
    run()
      .catch((error) => say({ failed: String(error), errors: bench.errors }))
      .then(async () => {
        const next = await (await fetch('/next', { method: 'POST' })).text();
        if (next !== '') location.href = next;
      });
  });
})();
