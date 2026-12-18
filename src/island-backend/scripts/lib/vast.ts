import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';

import { FlightError, type Runtime } from './runtime.ts';

const image = 'docker.io/vastai/kvm:ubuntu_desktop_22.04-2025-11-21';
const countries = ['FI', 'EE', 'LV', 'LT', 'PL', 'DE', 'SE', 'NO', 'NL'];
const gpus = [
  'RTX 3080',
  'RTX 3080 Ti',
  'RTX 3090',
  'RTX 4070 Ti',
  'RTX 4080',
  'RTX 4090',
];
const disk = 75;
const limit = 0.5;
export const seconds = 1800;
const id = z.number().int().positive();
export const hourly = z.number().positive().lt(limit);

const eligible = z.object({
  verification: z.literal('verified'),
  vms_enabled: z.literal(true),
  rentable: z.literal(true),
  rented: z.literal(false),
  is_bid: z.literal(false).nullish(),
  num_gpus: z.literal(1),
  gpu_name: z
    .string()
    .refine((value) => gpus.includes(value.replaceAll('_', ' '))),
  geolocation: z
    .string()
    .refine((value) =>
      countries.includes(value.split(',').at(-1)?.trim() ?? ''),
    ),
  direct_port_count: z.number().gte(7),
  disk_space: z.number().gte(disk),
  reliability: z.number().gte(0.98),
  duration: z.number().gte(seconds),
  id,
  dph_total: hourly,
});

export function choose(offers: unknown[]) {
  const [best] = offers
    .flatMap((item) => {
      const result = eligible.safeParse(item);
      return result.success ? [result.data] : [];
    })
    .toSorted((a, b) => a.dph_total - b.dph_total);
  if (!best)
    throw new FlightError('No eligible nearby desktop under $0.50/hour');
  return best;
}

const list = z.object({
  success: z.literal(true),
  next_token: z.literal('').nullish(),
  instances: z.array(z.looseObject({ id, label: z.string().nullable() })),
});
const orderResult = z.object({ success: z.literal(true), new_contract: id });

export function vast(io: Runtime, key: string, state: string) {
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

  async function search() {
    const response = await api('v0/bundles', 'POST', {
      limit: 100,
      type: 'ondemand',
      allocated_storage: disk,
      verified: { eq: true },
      rentable: { eq: true },
      rented: { eq: false },
      num_gpus: { eq: 1 },
      vms_enabled: { eq: true },
      gpu_name: {
        in: [...gpus, ...gpus.map((gpu) => gpu.replaceAll(' ', '_'))],
      },
      geolocation: { in: countries },
      direct_port_count: { gte: 7 },
      duration: { gte: seconds },
      disk_space: { gte: disk },
      reliability: { gte: 0.98 },
      dph_total: { lt: limit },
      order: [['dph_total', 'asc']],
    });
    const { offers } = z.object({ offers: z.unknown() }).parse(response);
    return choose(Array.isArray(offers) ? offers : [offers]);
  }

  async function order(offerId: number, label: string) {
    // A lost response must never cause a second order. Persist before the only PUT.
    writeFileSync(state, JSON.stringify({ label }), {
      mode: 0o600,
      flag: 'wx',
    });
    const response = await api(`v0/asks/${offerId}`, 'PUT', {
      image,
      vm: true,
      runtype: 'ssh_direct',
      disk,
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
  return { instances, search, order, cleanup };
}
export type Vast = ReturnType<typeof vast>;
