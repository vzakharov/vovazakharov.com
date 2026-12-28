/**
 * The clouds as three.js draws them: every pixel marched for the fine look, a
 * sixteenth as many for the swift one, the rest carried over from the last
 * frame. How high and how wide clouds are is the page's `sky`'s; the real
 * look's clouds are `real-painter`'s.
 */

export { type CloudNodes, cloudNodes } from './ui/cloud-nodes';
export { type Clouded, swiftClouds } from './ui/swift-clouds';
