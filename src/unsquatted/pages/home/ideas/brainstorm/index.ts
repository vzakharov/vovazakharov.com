/**
 * The model that thinks up variations of a name, run on the visitor's own
 * graphics card: whether it can run there, its download, which can be stopped
 * or deleted, and the asking. What the visitor sees of it is `offer`'s.
 */

export {
  forgetModel,
  isStopped,
  loadProgress,
  modelCached,
  modelDtype,
  modelReady,
  startModel,
  stopModel,
  suggest,
  watchLoad,
} from './lib/local-model';
