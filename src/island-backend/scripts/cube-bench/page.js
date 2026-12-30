// Laid into /cube?play ahead of its own scripts: times the scene's pass by the
// GPU's own stamps at each of the poses the server hands out, sends the times
// and a picture of each back, and goes on to the page the server names next.
(() => {
  // Gone before React compares the page with what it expects of it.
  document.currentScript.remove();
  const { poses, frames, longestMs } = globalThis.__plan;
  const bench = { scene: [], ends: [], errors: [], owners: [], doing: 'loading', grab: null, timed: false, info: '' };

  const tell = (path, body) => fetch(path, { method: 'POST', body });
  const say = (what) => tell('/told', JSON.stringify(what));
  addEventListener('error', ({ message }) => bench.errors.push(message));
  const wrong = console.error;
  console.error = (...what) => {
    bench.errors.push(what.map(String).join(' ').slice(0, 300));
    wrong(...what);
  };
  addEventListener('unhandledrejection', ({ reason }) => bench.errors.push(String(reason)));

  /** What is kept of a device, by it, its queue, its encoders and its canvases. */
  const owners = new WeakMap();
  const request = GPUAdapter.prototype.requestDevice;
  GPUAdapter.prototype.requestDevice = async function (descriptor) {
    const device = await request.call(this, descriptor);
    const { vendor, architecture, device: card, description } = this.info;
    bench.info = [vendor, architecture, card, description].filter(Boolean).join(' ');
    bench.timed = device.features.has('timestamp-query');
    device.addEventListener('uncapturederror', ({ error }) => bench.errors.push(error.message.slice(0, 300)));
    device.lost.then(({ message }) => bench.errors.push(`device lost: ${message}`));
    const slots = bench.timed
      ? Array.from({ length: 6 }, () => ({
          querySet: device.createQuerySet({ type: 'timestamp', count: 2 }),
          resolved: device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }),
          read: device.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }),
        }))
      : [];
    // The page opens a second device, for the pictures of its rooms.
    const own = { device, slots, canvas: null, submits: 0, scenes: 0 };
    bench.owners.push(own);
    owners.set(device.queue, own);
    const encoder = device.createCommandEncoder;
    device.createCommandEncoder = (...given) => {
      const made = encoder.apply(device, given);
      owners.set(made, own);
      return made;
    };
    owners.set(device, own);
    return device;
  };

  // The canvas's own texture, readable, for the picture of a frame.
  const configure = GPUCanvasContext.prototype.configure;
  GPUCanvasContext.prototype.configure = function (options) {
    const usage = (options.usage ?? GPUTextureUsage.RENDER_ATTACHMENT) | GPUTextureUsage.COPY_SRC;
    owners.set(this, owners.get(options.device));
    return configure.call(this, { ...options, usage });
  };
  const current = GPUCanvasContext.prototype.getCurrentTexture;
  GPUCanvasContext.prototype.getCurrentTexture = function () {
    const texture = current.call(this);
    const own = owners.get(this);
    if (own) own.canvas = texture;
    return texture;
  };

  // The scene's pass is the one with three targets and a depth.
  const scenes = new WeakSet();
  const pending = new WeakMap();
  const begin = GPUCommandEncoder.prototype.beginRenderPass;
  GPUCommandEncoder.prototype.beginRenderPass = function (descriptor) {
    const isScene = descriptor.depthStencilAttachment && [...descriptor.colorAttachments].length === 3;
    if (isScene) scenes.add(this);
    const slot = isScene && !pending.has(this) ? owners.get(this)?.slots.pop() : undefined;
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
    if (scenes.has(this)) scenes.add(buffer);
    return buffer;
  };
  const submit = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (buffers) {
    const list = [...buffers];
    const own = owners.get(this);
    const isScene = list.some((buffer) => scenes.has(buffer));
    submit.call(this, list);
    own.submits += 1;
    if (isScene) own.scenes += 1;
    for (const buffer of list) {
      const slot = reads.get(buffer);
      if (!slot) continue;
      bench.ends.push(performance.now());
      slot.read.mapAsync(GPUMapMode.READ).then(() => {
        const [from, to] = new BigInt64Array(slot.read.getMappedRange());
        bench.scene.push(Number(to - from) / 1e6);
        slot.read.unmap();
        own.slots.push(slot);
      });
    }
    if (isScene && own.canvas) bench.size = [own.canvas.width, own.canvas.height];
    if (isScene && bench.grab && own.canvas) {
      const { canvas, device } = own;
      const { width, height, format } = canvas;
      const row = Math.ceil((width * 4) / 256) * 256;
      const read = device.createBuffer({ size: row * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const encoder = device.createCommandEncoder();
      encoder.copyTextureToBuffer({ texture: canvas }, { buffer: read, bytesPerRow: row }, [width, height]);
      submit.call(this, [finish.call(encoder)]);
      const { grab } = bench;
      bench.grab = null;
      read.mapAsync(GPUMapMode.READ).then(() => {
        grab({ width, height, row, format, pixels: read.getMappedRange().slice(0) });
        read.destroy();
      });
    }
  };

  // Two frames on their way to the screen at most. Nothing else holds the page
  // back where the browser waits for no display, and what is timed or pictured
  // would be a frame asked for long before.
  const frame = globalThis.requestAnimationFrame.bind(globalThis);
  const dropped = new Set();
  let asked = 0;
  let last = Promise.resolve();
  let before = last;
  globalThis.requestAnimationFrame = (callback) => {
    const id = ++asked;
    frame(async () => {
      await before;
      if (dropped.delete(id)) return;
      callback(performance.now());
      before = last;
      last = Promise.all(bench.owners.map(({ device }) => device.queue.onSubmittedWorkDone())).catch(() => {});
    });
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => dropped.add(id);

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const until = async (isTrue, ms, what) => {
    const from = performance.now();
    while (!isTrue()) {
      if (performance.now() - from > ms) throw new Error(`waited too long for ${what}`);
      await sleep(50);
    }
  };

  // What a page that got stuck was doing.
  const { beatMs } = globalThis.__plan;
  if (beatMs)
    setInterval(() => {
      const devices = bench.owners.map(({ submits, scenes, slots }) => [submits, scenes, slots.length]);
      say({ beat: bench.doing, devices, timed: bench.scene.length, errors: bench.errors.slice(0, 3) });
    }, beatMs);

  const run = async () => {
    await until(() => typeof globalThis.__cubePlay?.ready === 'function', 120_000, 'the page');
    // The page may start its scene, drop it and start again as it settles.
    for (let left = 8; ; left--) {
      try {
        await sleep(500);
        await globalThis.__cubePlay.ready();
        break;
      } catch (error) {
        if (left === 0) throw error;
      }
    }
    const play = globalThis.__cubePlay;
    for (const [index, { n, middle, yaw }] of poses.entries()) {
      const x = BigInt(middle);
      bench.doing = `pose ${index}`;
      await play.setPose({ n, x, y: x, u: 0.3, v: 0.35, eyeAbove: globalThis.__plan.eye, scale: 1, yaw, elevation: -0.1 });
      bench.doing = `timing ${index}`;
      await sleep(globalThis.__plan.settleMs);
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
        size: bench.size ?? [0, 0],
        gpu: bench.info,
        timed: bench.timed,
        errors: bench.errors.splice(0),
      });
      if (globalThis.__plan.pictures) {
        bench.doing = `picture ${index}`;
        const shot = await Promise.race([new Promise((resolve) => (bench.grab = resolve)), sleep(globalThis.__plan.patienceMs)]);
        if (shot) {
          const { width, height, row, format, pixels } = shot;
          await tell(`/shot?pose=${index}&width=${width}&height=${height}&row=${row}&format=${format}`, pixels);
        }
      }
    }
  };
  addEventListener('load', () => {
    run()
      .catch((error) => say({ failed: String(error), errors: bench.errors, page: document.body.innerText.slice(0, 400) }))
      .then(async () => {
        const next = await (await fetch('/next', { method: 'POST' })).text();
        if (next !== '') location.href = next;
      });
  });
})();
