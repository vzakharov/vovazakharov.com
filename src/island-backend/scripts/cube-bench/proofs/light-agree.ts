/**
 * Asks the shaders of #349 and the drafted ones the same questions, on random
 * rooms and points, and counts where they answer differently. `--break` puts a
 * fault in the draft first, which this has to catch.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { z } from 'zod';

import { assemble } from '@/gpu/shared/shader';
import { LIGHT } from '@/cube/entities/theme/kit/lib/light.shader.generated';

import { launch, openTab, visit, WEBGPU_FLAGS } from '@/scene/scripts/lib/cdp';
import { serveBlank } from '@/scene/scripts/lib/webgpu-verdict';

const at = (file: string): string => execFileSync('git', ['show', `9781ebcd3e:${file}`], { encoding: 'utf8' });
const KIT = 'src/cube/entities/theme/kit/lib';
const STAGE = 'src/cube/pages/cube/floor/lib/floor-stage.wgsl';
const squareOf = (text: string): string =>
  text.slice(text.indexOf('fn squareOf('), text.indexOf('fn surfOf('));

/** The old listings under names of their own. */
const olds = [at(`${KIT}/walls.wgsl`), at(`${KIT}/light.wgsl`)].map((text) => text.replaceAll(/^import .*$/gm, ''));
let was = `${olds.join('\n')}\n${squareOf(at(STAGE))}`;
const named = [...was.matchAll(/^(?:fn|const|struct) (\w+)/gm)].map(([, name]) => name ?? '');
for (const name of named) was = was.replaceAll(new RegExp(`\\b${name}\\b`, 'g'), `was_${name}`);

let now = `${assemble([LIGHT])}\n${squareOf(fs.readFileSync(STAGE, 'utf8'))}`;
const breaks: Record<string, [string, string]> = {
  order: ['crossed.y < crossed.x) |', 'crossed.y > crossed.x) |'],
  corner: ['edge > CORNER_REACH &&', 'edge > 0.4 &&'],
  range: ['off - 0.5 * (ROOM.xz - pitch)', 'off - 0.3 * (ROOM.xz - pitch)'],
};
const broken = breaks[process.argv[2] ?? ''];
if (broken) {
  if (!now.includes(broken[0])) throw new Error(`no ${broken[0]}`);
  now = now.replace(...broken);
}

const CHECKS = ['lamps lit', 'highlight', 'air', 'corner dimming', 'mirrored panels', 'square', 'nearest side'];
const code = `${now}
${was}
struct Told { asked: atomic<u32>, some: array<atomic<u32>, 8>, off: array<atomic<u32>, 8>, worst: array<atomic<u32>, 8> };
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
  if ((roll() & 1u) == 0u) { return 0u; }
  return ((1u + roll() % 3u) << 2u) | (roll() & 3u);
}
fn differs(k: u32, a: f32, b: f32) {
  if (b != 0.0) { atomicAdd(&told.some[k], 1u); }
  let off = abs(a - b);
  if (off > 0.0001 * max(1.0, abs(b))) { atomicAdd(&told.off[k], 1u); }
  atomicMax(&told.worst[k], u32(min(off, 4000.0) * 1000000.0));
}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  word = id.x * 7919u + round.x * 1000003u + 17u;
  roll();
  for (var n = 0u; n < 4u; n++) {
    var s: Surf;
    s.walls = (roll() & roll() & 0xffffffu) | (slanted() << 24u);
    s.around = 0u;
    if ((roll() & 3u) != 0u) { for (var k = 0u; k < 8u; k++) { s.around |= slanted() << (4u * k); } }
    s.flags = (roll() | roll()) & 511u;
    s.cell = vec2u(roll(), roll()) & vec2u(63u);
    s.time = share() * 3600.0;
    s.hour = roll() & 1023u;
    s.kind = WALL;
    let turn = roll() % 5u;
    var normal = vec3f(0.0, select(-1.0, 1.0, (roll() & 1u) == 0u), 0.0);
    if (turn == 1u) { normal = vec3f(vec2f(wayOut(roll() & 3u)), 0.0).xzy; }
    if (turn == 2u) { normal = normalize(vec3f(vec2f(wayToward(roll() & 3u)), 0.0).xzy); }
    if (turn == 3u) { normal = normalize(vec3f(share(), share(), share()) - 0.5); }
    if (turn != 0u && turn != 4u) { s.kind = WALL; } else { s.kind = FLOOR; }
    s.normal = normal;
    s.view = normalize(vec3f(share(), share(), share()) - 0.5);
    s.square = vec2i(0);
    let spot = (vec2f(share(), share()) * 2.0 - 0.5) * ROOM.xz;
    let squares = abs(vec2f(squareOf(s, spot) - was_squareOf(s, spot)));
    differs(5u, squares.x + squares.y, 0.0);
    if (any(was_squareOf(s, spot) != vec2i(0))) { atomicAdd(&told.some[5], 1u); }
    if ((roll() & 1u) == 0u) {
      let side = wayOut(roll() & 3u);
      if (cutCorner(s, side) != NO_CORNER) { s.square = side; }
    }
    let wants = any(s.square != vec2i(0));
    for (var k = 0u; k < 40u; k++) {
      s.p = vec3f(share() * ROOM.x, share() * ROOM.y, share() * ROOM.z);
      if ((was_pastSlant(s, s.square, s.p.xz) != NO_CORNER) == wants) { break; }
    }
    if ((was_pastSlant(s, s.square, s.p.xz) != NO_CORNER) != wants) { continue; }
    let grid = 1 + i32(roll() % 4u);
    let size = vec2f(0.2 + share(), 0.2 + share()) * (1.5 / f32(grid));
    let stutter = select(0.0, 0.3, (roll() & 1u) == 0u);
    let gloss = share();
    let is = lampReach(s, normal, gloss, Lamps(vec3f(1.0), vec3f(0.0), grid, size, stutter));
    let old = was_lampReach(s, normal, gloss, was_Lamps(vec3f(1.0), vec3f(0.0), grid, size, stutter));
    atomicAdd(&told.asked, 1u);
    differs(0u, is.x, old.x);
    differs(1u, is.y, old.y);
    differs(2u, is.z, old.z);
    differs(3u, cornerShade(s) - 1.0, was_cornerShade(s) - 1.0);
    let plane = normalize(vec3f(0.0, 1.0, 0.0) + 0.1 * (vec3f(share(), share(), share()) - 0.5));
    differs(4u, panelsMirrored(s, plane, 0.1, Lamps(vec3f(1.0), vec3f(0.0), grid, size, stutter)).x,
      was_panelsMirrored(s, plane, 0.1, was_Lamps(vec3f(1.0), vec3f(0.0), grid, size, stutter)).x);
    differs(6u, toNearestSide(s), was_toNearestSide(s));
  }
}
`;

const asking = `(async () => {
  const device = await (await navigator.gpu.requestAdapter()).requestDevice();
  const errors = [];
  device.addEventListener('uncapturederror', ({ error }) => errors.push(error.message));
  const module = device.createShaderModule({ code: ${JSON.stringify(code)} });
  const { messages } = await module.getCompilationInfo();
  const bad = messages.filter(({ type }) => type === 'error').map(({ lineNum, message }) => lineNum + ' ' + message);
  if (bad.length > 0) return { errors: bad, counts: [] };
  const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'main' } });
  const told = device.createBuffer({ size: 100, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
  const read = device.createBuffer({ size: 100, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  for (let round = 0; round < 12; round++) {
    const uniform = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(uniform, 0, new Uint32Array([round, 0, 0, 0]));
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: told } }, { binding: 1, resource: { buffer: uniform } } ] }));
    pass.dispatchWorkgroups(1024);
    pass.end();
    device.queue.submit([encoder.finish()]);
    await device.queue.onSubmittedWorkDone();
  }
  const encoder = device.createCommandEncoder();
  encoder.copyBufferToBuffer(told, 0, read, 0, 100);
  device.queue.submit([encoder.finish()]);
  await read.mapAsync(GPUMapMode.READ);
  return { errors, counts: [...new Uint32Array(read.getMappedRange())] };
})()`;

const Answer = z.object({ errors: z.array(z.string()), counts: z.array(z.number()) });
const page = await serveBlank();
const browser = await launch(WEBGPU_FLAGS);
try {
  const tab = await openTab(browser, (message) => {
    throw new Error(message);
  });
  await visit(tab, page.origin);
  const { errors, counts } = await tab.evaluate(asking, Answer, { awaitPromise: true });
  for (const error of errors) process.stdout.write(`error ${error}\n`);
  process.stdout.write(`${broken ? `broken on purpose: ${process.argv[2] ?? ''}` : 'draft'}; asked ${String(counts[0])}\n`);
  for (const [k, name] of CHECKS.entries()) {
    process.stdout.write(
      `  ${name.padEnd(16)} not nothing ${String(counts[1 + k])}, differ ${String(counts[9 + k])}, worst ${String((counts[17 + k] ?? 0) / 1e6)}\n`,
    );
  }
} finally {
  await browser.close();
  page.close();
}
