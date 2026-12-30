/**
 * The folding engine: a sheet of paper taken through its steps, and what each
 * step asks of real paper and real hands.
 */

export { creasePatternSvg } from './crease-pattern.ts';
export { run, type Step, type StepSpec } from './fold.ts';
export { add, normalize, rotate, side, sub, type Vec } from './geometry.ts';
export { DEFAULT_PAPER, PAPER_IDS, PAPERS } from './paper.ts';
export { physics, REVERSE_LAYERS_ERROR, type StepReport } from './physics.ts';
export { relaxSequence } from './sequence.ts';
export { type Snapshot, snapshot } from './snapshot.ts';
export { type Vec3 } from './space.ts';
export { type FoldDirection, type FoldState, where } from './state.ts';
export { stepsSchema } from './steps-file.ts';
