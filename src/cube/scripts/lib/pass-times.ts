import { z } from 'zod';

const KEPT = '__passTimes';

/**
 * Laid into a page ahead of its own scripts: keeps the milliseconds the GPU
 * spent on each scene pass, by its own timestamps where it has them, and the
 * instants those passes were handed over. The scene's is the pass with a depth
 * and three colour targets.
 */
export const TIMING = `(() => {
  const kept = { passes: [], submitted: [] };
  globalThis.${KEPT} = kept;
  const devices = [];
  const slotsOf = new WeakMap();
  const requestDevice = GPUAdapter.prototype.requestDevice;
  GPUAdapter.prototype.requestDevice = async function (descriptor) {
    const device = await requestDevice.call(this, descriptor);
    devices.push(device);
    const slots = Array.from({ length: device.features.has('timestamp-query') ? 6 : 0 }, () => ({
      querySet: device.createQuerySet({ type: 'timestamp', count: 2 }),
      resolved: device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }),
      read: device.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }),
      free: () => slots,
    }));
    const createCommandEncoder = device.createCommandEncoder;
    device.createCommandEncoder = (...given) => {
      const encoder = createCommandEncoder.apply(device, given);
      slotsOf.set(encoder, slots);
      return encoder;
    };
    return device;
  };

  // By an encoder, and then by the buffer it finishes as: the slot its scene
  // pass is timed in, or null for a scene pass that found none free.
  const scenes = new WeakMap();
  const beginRenderPass = GPUCommandEncoder.prototype.beginRenderPass;
  GPUCommandEncoder.prototype.beginRenderPass = function (descriptor) {
    const isScene = descriptor.depthStencilAttachment && [...descriptor.colorAttachments].length === 3;
    if (!isScene || scenes.has(this)) return beginRenderPass.call(this, descriptor);
    const slot = slotsOf.get(this)?.pop() ?? null;
    scenes.set(this, slot);
    if (slot === null) return beginRenderPass.call(this, descriptor);
    const { querySet } = slot;
    return beginRenderPass.call(this, {
      ...descriptor,
      timestampWrites: { querySet, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 },
    });
  };
  const finish = GPUCommandEncoder.prototype.finish;
  GPUCommandEncoder.prototype.finish = function (...given) {
    const slot = scenes.get(this);
    if (slot) {
      this.resolveQuerySet(slot.querySet, 0, 2, slot.resolved, 0);
      this.copyBufferToBuffer(slot.resolved, 0, slot.read, 0, 16);
    }
    const buffer = finish.apply(this, given);
    if (slot !== undefined) scenes.set(buffer, slot);
    return buffer;
  };
  const submit = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (buffers) {
    const list = [...buffers];
    submit.call(this, list);
    for (const buffer of list) {
      const slot = scenes.get(buffer);
      if (slot === undefined) continue;
      kept.submitted.push(performance.now());
      slot?.read.mapAsync(GPUMapMode.READ).then(() => {
        const [from, to] = new BigInt64Array(slot.read.getMappedRange());
        kept.passes.push(Number(to - from) / 1e6);
        slot.read.unmap();
        slot.free().push(slot);
      });
    }
  };

  // Two frames on their way to the screen at most: with no display to wait for,
  // nothing else holds the page back from asking for hundreds.
  const requestAnimationFrame = globalThis.requestAnimationFrame.bind(globalThis);
  const dropped = new Set();
  let asked = 0;
  let last = Promise.resolve();
  let before = last;
  globalThis.requestAnimationFrame = (callback) => {
    const id = ++asked;
    requestAnimationFrame(async () => {
      await before;
      if (dropped.delete(id)) return;
      callback(performance.now());
      before = last;
      last = Promise.all(devices.map(({ queue }) => queue.onSubmittedWorkDone())).catch(() => {});
    });
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => dropped.add(id);
})()`;

/** What one stretch of drawing came to, in milliseconds. */
export const timesSchema = z.object({
  /** The GPU's time on each scene pass; empty where the adapter keeps none. */
  passes: z.array(z.number()),
  /** From one frame to the next, on average. */
  frame: z.number(),
});

type Stretch = {
  settleMs: number;
  /** How many frames are enough. */
  enough: number;
  longestMs: number;
};

/**
 * Page source, awaited to `timesSchema`: once the page has settled, times
 * `enough` frames, or as many as `longestMs` holds, three at the least.
 */
export const stretchTimed = ({
  settleMs,
  enough,
  longestMs,
}: Stretch): string =>
  `(async () => {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const { passes, submitted } = globalThis.${KEPT};
    await sleep(${String(settleMs)});
    passes.length = 0;
    submitted.length = 0;
    const from = performance.now();
    while (
      submitted.length < 3 ||
      (submitted.length < ${String(enough)} && performance.now() - from < ${String(longestMs)})
    ) {
      if (performance.now() - from > 120_000) throw new Error('The page stopped drawing');
      await sleep(20);
    }
    const frame = (submitted.at(-1) - submitted[0]) / (submitted.length - 1);
    return { passes: [...passes], frame };
  })()`;
