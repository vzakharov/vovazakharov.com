/**
 * Asks the old wall walk and the new per-room lookup the same questions, on
 * random walls, points and places, and counts where they differ.
 */
import { execFileSync } from 'node:child_process';
import { z } from 'zod';

import { assemble } from '@/gpu/shared/shader';
import { WAYS } from '@/cube/entities/theme/kit/lib/ways.shader.generated';

import { launch, openTab, visit, WEBGPU_FLAGS } from '@/scene/scripts/lib/cdp';
import { serveBlank } from '@/scene/scripts/lib/webgpu-verdict';

const old = execFileSync('git', ['show', '9781ebcd3e:src/cube/entities/theme/kit/lib/light.wgsl'], { encoding: 'utf8' });
const walk = old
  .slice(old.indexOf('/// Whether no wall stands between'), old.indexOf('/// The room whose lamps hang'))
  .replace('fn reaches(', 'fn walked(');

const GROUPS = 4096;
const code = `${assemble([WAYS])}
${walk}
struct Told {
  asked: atomic<u32>,
  open: atomic<u32>,
  differ: atomic<u32>,
  near: atomic<u32>,
  kept: atomic<u32>,
  rows: array<vec4f, 64>,
};
@group(0) @binding(0) var<storage, read_write> told: Told;
@group(0) @binding(1) var<uniform> round: vec4u;
var<private> word: u32;
fn roll() -> u32 {
  word = word * 747796405u + 2891336453u;
  let mixed = ((word >> ((word >> 28u) + 4u)) ^ word) * 277803737u;
  return (mixed >> 22u) ^ mixed;
}
fn share() -> f32 { return f32(roll() >> 8u) / 16777216.0; }
fn slanted() -> u32 {
  if ((roll() & 3u) == 0u) { return 0u; }
  return ((1u + roll() % 3u) << 2u) | (roll() & 3u);
}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  word = id.x * 7919u + round.x * 1000003u + 17u;
  roll();
  for (var n = 0u; n < 32u; n++) {
    var s: Surf;
    s.walls = (roll() & roll() & 0xffffffu) | (slanted() << 24u);
    s.around = 0u;
    for (var k = 0u; k < 8u; k++) { s.around |= slanted() << (4u * k); }
    s.square = vec2i(0);
    if ((roll() & 1u) == 0u) {
      let side = wayOut(roll() & 3u);
      if (cutCorner(s, side) != NO_CORNER) { s.square = side; }
    }
    // A point before its own room's slanted wall, or past its square's.
    let wants = any(s.square != vec2i(0));
    for (var k = 0u; k < 40u; k++) {
      s.p = vec3f(share() * ROOM.x, share() * ROOM.y, share() * ROOM.z);
      if ((pastSlant(s, s.square, s.p.xz) != NO_CORNER) == wants) { break; }
    }
    if ((pastSlant(s, s.square, s.p.xz) != NO_CORNER) != wants) { continue; }
    let start = inRoom(s).xz;
    var by = vec2i(vec2u(roll() % 3u, roll() % 3u)) - 1;
    var place = vec2f(share(), share()) * ROOM.xz;
    if ((round.y & 1u) == 1u) {
      // As a mirrored ray finds it: anywhere, the square clamped to the nine.
      let hit = start + (vec2f(share(), share()) - 0.5) * 60.0;
      by = clamp(vec2i(floor(hit / ROOM.xz)), vec2i(-1), vec2i(1));
      place = hit - vec2f(by) * ROOM.xz;
    }
    let past = pastSlant(s, by, place);
    let to = place + vec2f(by) * ROOM.xz - start;
    let was = walked(s, by, to, past);
    let is = reaches(s, by, to, past);
    atomicAdd(&told.asked, 1u);
    if (was) { atomicAdd(&told.open, 1u); }
    if (was != is) {
      atomicAdd(&told.differ, 1u);
      // How near the way passes to the end or the middle of a side, in metres.
      let crossed = toLines(s, by) / to;
      let at = start.yx + to.yx * crossed;
      let off = abs(fract(at / (0.5 * ROOM.x) + 0.5) - 0.5) * 0.5 * ROOM.x;
      if (min(off.x, off.y) < 0.0001) { atomicAdd(&told.near, 1u); }
      else {
        let row = atomicAdd(&told.kept, 1u);
        if (row < 32u) {
          told.rows[2u * row] = vec4f(vec2f(s.square), vec2f(by));
          told.rows[2u * row + 1u] = vec4f(start, to);
        }
      }
    }
  }
}
`;

const asking = `(async () => {
  const adapter = await navigator.gpu.requestAdapter();
  const device = await adapter.requestDevice();
  const errors = [];
  device.addEventListener('uncapturederror', ({ error }) => errors.push(error.message));
  const module = device.createShaderModule({ code: ${JSON.stringify(code)} });
  const { messages } = await module.getCompilationInfo();
  const bad = messages.filter(({ type }) => type === 'error').map(({ lineNum, message }) => lineNum + ' ' + message);
  if (bad.length > 0) return { errors: bad, rounds: [] };
  const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'main' } });
  const size = 32 + 64 * 16;
  const rounds = [];
  for (let round = 0; round < 8; round++) {
    const told = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const read = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const uniform = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(uniform, 0, new Uint32Array([round, round, 0, 0]));
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: told } }, { binding: 1, resource: { buffer: uniform } } ] }));
    pass.dispatchWorkgroups(${GROUPS});
    pass.end();
    encoder.copyBufferToBuffer(told, 0, read, 0, size);
    device.queue.submit([encoder.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const range = read.getMappedRange();
    rounds.push({ counts: [...new Uint32Array(range, 0, 5)], rows: [...new Float32Array(range, 32, 32)] });
  }
  return { errors, rounds };
})()`;

const Answer = z.object({
  errors: z.array(z.string()),
  rounds: z.array(z.object({ counts: z.array(z.number()), rows: z.array(z.number()) })),
});

const page = await serveBlank();
const browser = await launch(WEBGPU_FLAGS);
try {
  const tab = await openTab(browser, (message) => {
    throw new Error(message);
  });
  await visit(tab, page.origin);
  const { errors, rounds } = await tab.evaluate(asking, Answer, { awaitPromise: true });
  for (const error of errors) process.stdout.write(`error ${error}\n`);
  for (const [round, { counts, rows }] of rounds.entries()) {
    const [asked, open, differ, near, kept] = counts;
    process.stdout.write(
      `${round % 2 === 1 ? 'mirrored' : 'lamps   '} asked ${asked}, open ${open}, differ ${differ}: on a tie ${near}, for real ${kept}\n`,
    );
    if ((kept ?? 0) > 0) process.stdout.write(`  ${rows.slice(0, 16).map((x) => x.toFixed(4)).join(' ')}\n`);
  }
} finally {
  await browser.close();
  page.close();
}
