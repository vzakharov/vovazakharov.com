<<<<<<< HEAD
/**
 * The clouds as three.js draws them: marched whole for the fine look, a share
 * of them each frame for the swift one, the rest carried over from the last.
 * How high and how wide clouds are is the page's `sky`'s; the real look's
 * clouds are `real-painter`'s.
 */

export { type CloudNodes, cloudNodes } from './ui/cloud-nodes';
export { type Clouded, swiftClouds } from './ui/swift-clouds';
=======
export { type CloudNodes, cloudNodes } from './march';
export { type Clouded, swiftClouds } from './swift';
>>>>>>> origin/main
