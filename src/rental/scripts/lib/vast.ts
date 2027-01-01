import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';

import type { WithKey } from '@/kernel/shared/typings';

import {
  isLabel,
  RENTAL_MS,
  type Renter,
  RENTERS,
} from '@/rental/shared/lease';

import {
  api,
  PublicError,
  type Question,
  retrying,
  type Runtime,
  statusOf,
} from './runtime.ts';

/** What each kind of host is rented with: its system image, and its disk in GB. */
const targets = {
  container: { image: 'nvidia/cuda:12.6.3-base-ubuntu22.04', disk: 24 },
  vm: {
    image: 'docker.io/vastai/kvm:ubuntu_desktop_22.04-2025-11-21',
    disk: 75,
  },
};
export type Host = keyof typeof targets;
type Preference = Host | 'auto';
const countries = ['FI', 'EE', 'LV', 'LT', 'PL', 'DE', 'SE', 'NO', 'NL', 'GB'];
const gpus = [
  'RTX 3080',
  'RTX 3080 Ti',
  'RTX 3090',
  'RTX 4070 Ti',
  'RTX 4080',
  'RTX 4090',
];
const minPorts = 7;
const minReliability = 0.98;
const minContainerCores = 3.5;
/** The most an hour may cost, in dollars and before traffic. */
export const limit = 0.5;
/** How long a rental lasts, which its offer must cover. */
export const seconds = RENTAL_MS / 1000;
const idSchema = z.number().int().positive();
export const hourlySchema = z.number().positive().lt(limit);

/** The country code ending Vast's `Germany, DE`. */
function country(location: string) {
  return location.split(',').at(-1)?.trim() ?? '';
}

/**
 * An offer worth renting. The search asks Vast for the same things, and this
 * holds it to them, since an order spends money on whatever it is given.
 */
const eligibleSchema = z.object({
  verification: z.literal('verified'),
  rentable: z.literal(true),
  rented: z.literal(false),
  is_bid: z.literal(false).nullish(),
  num_gpus: z.literal(1),
  gpu_name: z
    .string()
    .refine((value) => gpus.includes(value.replaceAll('_', ' '))),
  geolocation: z.string().refine((value) => countries.includes(country(value))),
  direct_port_count: z.number().gte(minPorts),
  disk_space: z.number(),
  reliability: z.number().gte(minReliability),
  duration: z.number().gte(seconds),
  id: idSchema,
  dph_total: hourlySchema,
  /** Dollars a gigabyte, sent and received. */
  inet_up_cost: z.number().optional(),
  inet_down_cost: z.number().optional(),
});

const vmCriteriaSchema = eligibleSchema.extend({
  vms_enabled: z.literal(true),
  is_vm_deverified: z.literal(false).nullish(),
});
const containerSchema = eligibleSchema.extend({
  // libx264 and Chrome shared just under four CPU cores in the trial.
  cpu_cores_effective: z.number().gte(minContainerCores),
});

export type Offer = z.infer<typeof eligibleSchema> & { host: Host };

/**
 * The cheapest eligible offer, one outside the UK if there is any. With
 * `traffic`, one that says what its traffic costs, and no more than that many
 * dollars a gigabyte. Never one of `gone`, which Vast may go on listing for a
 * while.
 */
export function choose(
  offers: unknown[],
  host: Host = 'vm',
  traffic?: number,
  gone: ReadonlySet<number> = new Set(),
): Offer | undefined {
  const criteriaSchema = host === 'vm' ? vmCriteriaSchema : containerSchema;
  const matches = offers
    .flatMap((item) => {
      const result = criteriaSchema.safeParse(item);
      return result.success && result.data.disk_space >= targets[host].disk
        ? [{ ...result.data, host }]
        : [];
    })
    .filter(
      ({ id, inet_up_cost: up, inet_down_cost: down }) =>
        !gone.has(id) &&
        (traffic === undefined ||
          Math.max(up ?? Infinity, down ?? Infinity) <= traffic),
    )
    .toSorted((a, b) => a.dph_total - b.dph_total);
  // A cheaper UK listing never displaces a preferred region.
  return (
    matches.find((item) => country(item.geolocation) !== 'GB') ?? matches.at(0)
  );
}

const doneSchema = z.object({ success: z.literal(true) });
/** Every instance the account has: an answer with more pages to come is refused. */
const listSchema = doneSchema.extend({
  next_token: z.literal('').nullish(),
  instances: z.array(
    z.looseObject({ id: idSchema, label: z.string().nullable() }),
  ),
});
const orderResultSchema = doneSchema.extend({ new_contract: idSchema });
/** Vast lists what it found, or answers with the only offer itself. */
const foundSchema = z.object({
  offers: z.union([
    z.array(z.unknown()),
    z.looseObject({ id: idSchema }).transform((offer) => [offer]),
  ]),
});
/** What the `stateFile` below holds. */
const vastRentalSchema = z.object({ label: z.string() });

/** The prepaid money, which Vast's own client reads as `credit` and its reference lists as `balance`. */
const accountSchema = z
  .object({ credit: z.number().optional(), balance: z.number().optional() })
  .transform(({ credit, balance }) => credit ?? balance)
  .pipe(z.number());

/** A new label, of the shape `isLabel` holds one to. */
export const newLabel = (renter: Renter, run: string) =>
  `${renter}-${run}-${randomBytes(12).toString('hex')}`;

/** Whether `label` names a machine `renter` ordered. */
export const isRentedBy = (renter: Renter, label: string | null) =>
  label?.startsWith(`${renter}-`) === true;

/** Whether `error` is Vast declining an order, with nothing rented: 404 and 410 for a card that is gone, and 400 now and then for one on offer a moment ago. */
export const isDeclined = (error: unknown) =>
  [400, 404, 410].includes(statusOf(error) ?? 0);

/** `key` is the Vast API key. */
type Renting = WithKey & {
  renter: Renter;
  /** The file that remembers the rental between the launch and the cleanup step. */
  stateFile: string;
  /** Which kind of host is searched for. */
  preference?: Preference;
  /** The most a gigabyte of traffic may cost, in dollars; any price where unset. */
  traffic?: number;
};

/** The Vast account, as one renter uses it. */
export function vast(
  io: Runtime,
  { key, renter, stateFile, preference = 'auto', traffic }: Renting,
) {
  const root = 'https://console.vast.ai/api';

  /**
   * `api` as the holder of `token`. Vast limits how often a key may ask, which
   * runs at the same time share, and does nothing of what it turns away for
   * that: so any such question is asked again, an order included.
   */
  const ask = async <T>(
    question: Question,
    schema: z.ZodType<T>,
    token = key,
  ) =>
    retrying(io, {
      act: async () => api({ ...question, token }, schema),
      again: (error) => statusOf(error) === 429,
      attempts: 12,
    });

  /** What the account rents now, as whoever holds `token` sees it. */
  async function instances(token = key) {
    const { instances: all } = await ask(
      {
        subject: 'The full Vast instance list',
        url: `${root}/v1/instances/`,
      },
      listSchema,
      token,
    );
    return all;
  }

  /** What the account rents now for any of `RENTERS`. */
  const rentals = async () =>
    (await instances()).filter(({ label }) =>
      RENTERS.some((one) => isRentedBy(one, label)),
    );

  /** Fails if the account already rents a machine for anyone. */
  async function ensureIdle() {
    if ((await rentals()).length > 0)
      throw new PublicError('A rental already exists');
  }

  /** The dollars left on the account, which takes a key with the `user_read` permission. */
  const credit = async () =>
    ask(
      { subject: 'The Vast credit', url: `${root}/v0/users/current/` },
      accountSchema,
    );

  /** The best offer of one kind of host, none of `gone`. */
  async function query(host: Host, gone?: ReadonlySet<number>) {
    const { disk } = targets[host];
    const body = {
      limit: 100,
      type: 'ondemand',
      allocated_storage: disk,
      verified: { eq: true },
      rentable: { eq: true },
      rented: { eq: false },
      num_gpus: { eq: 1 },
      ...(host === 'vm'
        ? { vms_enabled: { eq: true } }
        : { cpu_cores_effective: { gte: minContainerCores } }),
      gpu_name: {
        in: [...gpus, ...gpus.map((gpu) => gpu.replaceAll(' ', '_'))],
      },
      geolocation: { in: countries },
      direct_port_count: { gte: minPorts },
      duration: { gte: seconds },
      disk_space: { gte: disk },
      reliability: { gte: minReliability },
      dph_total: { lt: limit },
      order: [['dph_total', 'asc']],
    };
    const { offers } = await ask(
      {
        subject: 'The Vast search',
        url: `${root}/v0/bundles/`,
        method: 'POST',
        body,
      },
      foundSchema,
    );
    return choose(offers, host, traffic, gone);
  }

  /** The offer to rent now, if there is one beside those `gone`. */
  async function search(gone?: ReadonlySet<number>) {
    // Stay in the original regions ahead of a UK fallback.
    let offer =
      preference === 'vm' ? undefined : await query('container', gone);
    if (
      preference !== 'container' &&
      (!offer || country(offer.geolocation) === 'GB')
    ) {
      const desktop = await query('vm', gone);
      if (!offer || (desktop && country(desktop.geolocation) !== 'GB'))
        offer = desktop;
    }
    if (offer) {
      const region =
        country(offer.geolocation) === 'GB' ? 'UK fallback' : 'Nearby';
      io.log(`${region} ${offer.host} available`);
    }
    return offer;
  }

  /** The label `stateFile` remembers. */
  const remembered = () =>
    vastRentalSchema.parse(JSON.parse(readFileSync(stateFile, 'utf8'))).label;

  /**
   * Rents `offer` under `label`, the only one this launch orders under. It is
   * on disk before the PUT, so a lost response leaves something to clean up by.
   * Another offer may be ordered only after a failure that `isDeclined`: after any
   * other, the machine may exist.
   */
  async function order(offer: Offer, label: string) {
    if (!existsSync(stateFile))
      writeFileSync(stateFile, JSON.stringify({ label }), {
        mode: 0o600,
        flag: 'wx',
      });
    else if (remembered() !== label)
      throw new PublicError('This launch has ordered under another label');
    const body = {
      ...targets[offer.host],
      ...(offer.host === 'vm'
        ? { vm: true }
        : {
            env: {
              NVIDIA_DRIVER_CAPABILITIES:
                'compute,utility,graphics,video,display',
            },
          }),
      runtype: 'ssh_direct',
      label,
      cancel_unavail: true,
    };
    const { new_contract } = await ask(
      {
        subject: 'The Vast order',
        url: `${root}/v0/asks/${offer.id}/`,
        method: 'PUT',
        body,
      },
      orderResultSchema,
    );
    return new_contract;
  }

  /**
   * Destroys what run `runId` rented, and fails unless Vast then lists nothing
   * under its label three times in a row: a lost order can still turn up late.
   */
  async function cleanup(runId: string) {
    if (!existsSync(stateFile)) return;
    const label = remembered();
    if (!isLabel(label, renter, runId))
      throw new PublicError('Invalid cleanup identity');

    /** Removes and looks again, until `absent` in a row have found nothing. */
    async function verify(attempts: number, absent: number): Promise<void> {
      if (attempts === 0)
        throw new PublicError(
          'Removal unconfirmed! Check Vast Instances immediately',
        );
      let consecutive = 0;
      try {
        const matches = (await instances()).filter((vm) => vm.label === label);
        if (matches.length === 0) consecutive = absent + 1;
        else
          await Promise.all(
            matches.map(async (vm) =>
              ask(
                {
                  subject: 'The Vast removal',
                  url: `${root}/v0/instances/${vm.id}/`,
                  method: 'DELETE',
                },
                z.unknown(),
              ),
            ),
          );
      } catch {
        // A failed list or lost DELETE response requires a fresh confirmation.
      }
      if (consecutive >= 3) {
        io.log('Confirmed no matching Vast rental remains');
        return;
      }
      await io.sleep(5000);
      return verify(attempts - 1, consecutive);
    }
    await verify(12, 0);
  }

  /** Lets the holder of `publicKey` into an instance already running. */
  async function attach(instance: number, publicKey: string) {
    await ask(
      {
        subject: 'The Vast SSH key',
        url: `${root}/v0/instances/${instance}/ssh`,
        method: 'POST',
        body: { ssh_key: publicKey },
      },
      doneSchema,
    );
  }
  return {
    instances,
    rentals,
    ensureIdle,
    credit,
    search,
    order,
    attach,
    cleanup,
  };
}
export type Vast = ReturnType<typeof vast>;
