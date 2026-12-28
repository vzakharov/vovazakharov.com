/**
 * One whole frame, pass after pass, from the rooms and the outside to the lens,
 * with what an open portal shows laid in its doorway. The pipelines it draws
 * floors by are `programs`'s, the mirrors `reflection`'s, and the arcade
 * machines' pictures `glasses`'.
 */

export { doorwayOpening, seenBeyond } from './lib/portal-frame';
export { FRAME_STAGES, type FrameStage } from './ui/frame-stages';
export type { Through } from './ui/portal-pass';
export { createRenderer, type Drawing, type Renderer } from './ui/renderer';
export type { Stage } from './ui/stage';
