/**
 * The clouds as the real look draws them: marched at half the frame's size,
 * laid over the scene, their shade baked for what lies under them. What a ray
 * meets is `march`'s; the rest of the frame is carried over by `carry`.
 */

export { shareInForce } from './ui/clouds-share';
export { cloudsLayer } from './ui/slot';
