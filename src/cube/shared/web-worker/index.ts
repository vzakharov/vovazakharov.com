/**
 * How a page and a web worker of its own talk: questions asked by key, urgent
 * ones answered first, a failure told as text. What is asked is each worker's.
 * The Worker behind the cube's backend is `cube-backend`'s.
 */

export { openAsking } from './asked-worker';
export { answerWith } from './worker-answers';
export { workerFailure } from './worker-failure';
