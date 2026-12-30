import type { Logger } from '@/backend/shared/log';

/** What every end of the Worker works with. */
export type Serving = {
  /** S, the key every ID and token is made under. */
  secret: string;
  log: Logger;
};
