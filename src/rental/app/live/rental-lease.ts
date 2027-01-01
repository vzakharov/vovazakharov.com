import type * as CF from '@cloudflare/workers-types';

import { answering, RefusedError } from '@/backend/shared/http';

import {
  labelAsked,
  type LauncherEnv,
  released,
  RENTAL_MS,
  rentalSchema,
} from '@/rental/shared/lease';

const RETRY_MS = 30_000;

/** What of a Durable Object's state a lease uses. */
type LeaseState = {
  storage: {
    kv: {
      get: (key: string) => unknown;
      put: (key: string, value: unknown) => void;
    };
    setAlarm: (at: number) => Promise<void>;
    deleteAlarm: () => Promise<void>;
    deleteAll: () => Promise<void>;
  };
};

/**
 * One rental's lease, in the Durable Object named by its label: once armed, its
 * alarm destroys the machine on time and asks again until Vast lists it no
 * more. Each rental has an object of its own, so any number are armed at once,
 * and publishing the Worker again leaves their alarms standing.
 */
export class RentalLease {
  private readonly state: LeaseState;
  private readonly env: LauncherEnv;

  constructor(state: LeaseState, env: LauncherEnv) {
    this.state = state;
    this.env = env;
  }

  private rental() {
    return rentalSchema.optional().parse(this.state.storage.kv.get('rental'));
  }

  /**
   * POST arms the alarm, GET says when it goes off. A second POST changes
   * nothing and answers as the first did, so a launcher that lost the answer
   * can ask again.
   */
  @answering
  async fetch({ method, url }: CF.Request): Promise<unknown> {
    const label = labelAsked(url);
    if (label === undefined) throw new RefusedError(404, 'Not found');
    if ((this.env.VAST_CLEANUP_KEY ?? '') === '')
      throw new RefusedError(503, 'Missing configuration');
    if (method !== 'GET' && method !== 'POST')
      throw new RefusedError(405, 'Method not allowed');
    const rental = this.rental();
    if (method === 'GET' || rental) return { deadline: rental?.deadline };
    const deadline = Date.now() + RENTAL_MS;
    this.state.storage.kv.put('rental', { label, deadline });
    await this.state.storage.setAlarm(deadline);
    return { deadline };
  }

  async alarm(): Promise<void> {
    const rental = this.rental();
    if (!rental) return;
    await this.state.storage.setAlarm(Date.now() + RETRY_MS);
    if (!(await released(rental.label, this.env.VAST_CLEANUP_KEY))) return;
    await this.state.storage.deleteAlarm();
    await this.state.storage.deleteAll();
  }
}
