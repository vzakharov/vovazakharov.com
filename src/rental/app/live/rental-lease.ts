import type * as CF from '@cloudflare/workers-types';

import { answering, RefusedError } from '@/backend/shared/http';

import {
  isLabel,
  type LauncherEnv,
  released,
  RENTAL_MS,
  rentalSchema,
} from '@/rental/shared/lease';

export type LeaseEnv = LauncherEnv & { RENTAL_LABEL?: string };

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
 * more. The label is kept here, since a later deploy brings another in `env`.
 */
export class RentalLease {
  private readonly state: LeaseState;
  private readonly env: LeaseEnv;

  constructor(state: LeaseState, env: LeaseEnv) {
    this.state = state;
    this.env = env;
  }

  private rental() {
    return rentalSchema.optional().parse(this.state.storage.kv.get('rental'));
  }

  /** POST arms the alarm, once; GET says when it goes off. */
  @answering
  async fetch({ method }: CF.Request): Promise<unknown> {
    const { RENTAL_LABEL: label = '', VAST_CLEANUP_KEY: token = '' } = this.env;
    if (!isLabel(label, 'gpu-run') || token === '')
      throw new RefusedError(503, 'Missing configuration');
    const rental = this.rental();
    if (method === 'GET') return { deadline: rental?.deadline };
    if (method !== 'POST' || rental) throw new RefusedError(409, 'Busy');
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
