/** Why a worker failed, by its `error` event, which says nothing where its script could not be loaded. */
export const workerFailure = (event: Event): string =>
  'message' in event ? String(event.message) : 'its script could not be loaded';
