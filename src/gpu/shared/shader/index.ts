/**
 * Shaders put together from pieces, each naming the pieces it calls, so that
 * one compiles only what it draws with. With them, numbers as WGSL literals,
 * and a hash that gives TypeScript the same word it gives the GPU.
 */

export { compiled, type Grouped } from './compiled';
export { HASH } from './hash.shader.generated';
export { hashOf, pointHash, unitOf } from './hash32';
export { fbm } from './noise';
export { vec3f } from './vec3f';
export { assemble, f32, vecf, type Wgsl, wgsl } from './wgsl';
