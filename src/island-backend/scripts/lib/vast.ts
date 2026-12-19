import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';

import { FlightError, type Runtime } from './runtime.ts';

const targets = {
  container: { image: 'nvidia/cuda:12.6.3-base-ubuntu22.04', disk: 24 },
  vm: {
    image: 'docker.io/vastai/kvm:ubuntu_desktop_22.04-2025-11-21',
    disk: 75,
  },
};
export type Host = keyof typeof targets;
export type Preference = Host | 'auto';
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
const limit = 0.5;
export const seconds = 1800;
const id = z.number().int().positive();
export const hourly = z.number().positive().lt(limit);

function country(location: string) {
  return location.split(',').at(-1)?.trim() ?? '';
}

const eligible = z.object({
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
  id,
  dph_total: hourly,
});

const vmCriteria = eligible.extend({
  vms_enabled: z.literal(true),
  is_vm_deverified: z.literal(false).nullish(),
});
const container = eligible.extend({
  // libx264 and Chrome shared just under four CPU cores in the trial.
  cpu_cores_effective: z.number().gte(minContainerCores),
});

export type Offer = z.infer<typeof eligible> & { host: Host };

export function choose(
  offers: unknown[],
  host: Host = 'vm',
): Offer | undefined {
  const criteria = host === 'vm' ? vmCriteria : container;
  const matches = offers
    .flatMap((item) => {
      const result = criteria.safeParse(item);
      return result.success && result.data.disk_space >= targets[host].disk
        ? [{ ...result.data, host }]
        : [];
    })
    .toSorted((a, b) => a.dph_total - b.dph_total);
  // A cheaper UK listing never displaces a preferred region.
  return (
    matches.find((item) => country(item.geolocation) !== 'GB') ?? matches.at(0)
  );
}

const list = z.object({
  success: z.literal(true),
  next_token: z.literal('').nullish(),
  instances: z.array(z.looseObject({ id, label: z.string().nullable() })),
});
const orderResult = z.object({ success: z.literal(true), new_contract: id });

export function vast(
  io: Runtime,
  key: string,
  state: string,
  preference: Preference = 'auto',
) {
  const api = async (
    path: string,
    method = 'GET',
    body?: unknown,
    token = key,
  ) => io.api(`https://console.vast.ai/api/${path}/`, token, method, body);
  async function instances(token = key) {
    const result = list.safeParse(
      await api('v1/instances', 'GET', undefined, token),
    );
    if (!result.success)
      throw new FlightError('Could not verify the full Vast instance list');
    return result.data.instances;
  }

  async function query(host: Host) {
    const { disk } = targets[host];
    const response = await api('v0/bundles', 'POST', {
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
    });
    const { offers } = z
      .object({
        offers: z.union([z.array(z.unknown()), z.looseObject({ id })]),
      })
      .parse(response);
    return choose(Array.isArray(offers) ? offers : [offers], host);
  }

  async function search() {
    // Stay in the original regions ahead of a UK fallback. A selection is
    // final once the lease is armed, even if an order times out.
    let offer = preference === 'vm' ? undefined : await query('container');
    if (
      preference !== 'container' &&
      (!offer || country(offer.geolocation) === 'GB')
    ) {
      const desktop = await query('vm');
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

  async function order(offer: Offer, label: string) {
    // A lost response must never cause a second order. Persist before the only PUT.
    writeFileSync(state, JSON.stringify({ label }), {
      mode: 0o600,
      flag: 'wx',
    });
    const response = await api(`v0/asks/${offer.id}`, 'PUT', {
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
    });
    const result = orderResult.safeParse(response);
    if (!result.success)
      throw new FlightError('Order failed or the result was uncertain');
    return result.data.new_contract;
  }

  async function cleanup(runId: string) {
    if (!existsSync(state)) return;
    const { label } = z
      .object({ label: z.string() })
      .parse(JSON.parse(readFileSync(state, 'utf8')));
    if (
      !/^island-\d+-[\da-f]{24}$/.test(label) ||
      !label.startsWith(`island-${runId}-`)
    )
      throw new FlightError('Invalid cleanup identity');

    async function verify(attempts: number, absent: number): Promise<void> {
      if (attempts === 0)
        throw new FlightError(
          'Removal unconfirmed! Check Vast Instances immediately',
        );
      let consecutive = 0;
      try {
        const matches = (await instances()).filter((vm) => vm.label === label);
        if (matches.length === 0) consecutive = absent + 1;
        else
          await Promise.all(
            matches.map(async (vm) => api(`v0/instances/${vm.id}`, 'DELETE')),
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
  async function attach(instance: number, publicKey: string) {
    const result = await io.api(
      `https://console.vast.ai/api/v0/instances/${instance}/ssh`,
      key,
      'POST',
      {
        ssh_key: publicKey,
      },
    );
    z.object({ success: z.literal(true) }).parse(result);
  }
  return { instances, search, order, attach, cleanup };
}
export type Vast = ReturnType<typeof vast>;
