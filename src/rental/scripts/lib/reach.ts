import { BlockList } from 'node:net';
import nodePath from 'node:path';
import { z } from 'zod';

import { PublicError, type Runtime } from './runtime.ts';
import { type Host, hourlySchema, type Vast } from './vast.ts';

/**
 * Every IPv4 range that is no machine on the public internet: the runner's own
 * network and its cloud's metadata service, among others. The launcher sends
 * the host key to whatever address Vast's answer names, so an address in here
 * is refused. Written out here, since IANA practically never changes the list:
 * https://www.iana.org/assignments/iana-ipv4-special-registry
 */
const notPublic = new BlockList();
for (const [network, bits] of [
  ['0.0.0.0', 8], // this network
  ['10.0.0.0', 8], // private
  ['100.64.0.0', 10], // behind a carrier's NAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local, cloud metadata included
  ['172.16.0.0', 12], // private
  ['192.0.0.0', 24], // protocol assignments
  ['192.0.2.0', 24], // documentation
  ['192.88.99.0', 24], // retired 6to4 relays
  ['192.168.0.0', 16], // private
  ['198.18.0.0', 15], // benchmarks
  ['198.51.100.0', 24], // documentation
  ['203.0.113.0', 24], // documentation
  ['224.0.0.0', 3], // multicast, reserved and broadcast
] as const)
  notPublic.addSubnet(network, bits);

/** How Vast says to reach a rental. A container may be running before it has a port. */
const addressSchema = z.object({
  public_ipaddr: z.ipv4().refine((ip) => !notPublic.check(ip)),
  ports: z
    .object({
      '22/tcp': z.array(z.object({ HostPort: z.unknown() })).nullish(),
    })
    .nullish(),
  machine_dir_ssh_port: z.unknown().optional(),
});
const portNumberSchema = z.coerce.number().int().min(1).max(65_535);
const sshPort = (at: z.infer<typeof addressSchema>) =>
  at.ports?.['22/tcp']?.[0]?.HostPort ?? at.machine_dir_ssh_port;

/**
 * The `ssh` arguments that reach the rental `item` as root, with the identity
 * and the known hosts in `directory` and nothing of the runner's own SSH setup.
 * Throws where Vast gave no port, or an address that is not public.
 */
export function sshTarget(item: unknown, directory: string) {
  const at = addressSchema.parse(item);
  const port = portNumberSchema.parse(sshPort(at));
  return [
    '-F',
    '/dev/null',
    '-i',
    nodePath.join(directory, 'identity'),
    '-p',
    String(port),
    '-o',
    'BatchMode=yes',
    '-o',
    'IdentitiesOnly=yes',
    '-o',
    'ConnectTimeout=6',
    '-o',
    'StrictHostKeyChecking=accept-new',
    '-o',
    `UserKnownHostsFile=${directory}/known_hosts`,
    `root@${at.public_ipaddr}`,
  ];
}

/**
 * The machine rented under `label`. What comes back waits for it to let us in,
 * with the `identity` in `directory`.
 */
export function reaching(
  io: Runtime,
  provider: Vast,
  directory: string,
  label: string,
) {
  /**
   * Waits for the machine to boot and let us in, and answers the `ssh`
   * arguments that do. Fails at once if it is not the machine ordered, at the
   * price agreed. `attached` says it has already been sent our key.
   */
  async function connect(
    instance: number,
    until: number,
    host: Host,
    attached = false,
  ): Promise<string[]> {
    if (io.now() >= until)
      throw new PublicError('The machine did not boot in time');
    await io.sleep(10_000);
    const items = await provider.instances().catch(() => []);
    const vm = items.find((item) => item.id === instance);
    if (vm?.['actual_status'] === 'running') {
      if (
        vm.label !== label ||
        !hourlySchema.safeParse(vm['dph_total']).success
      )
        throw new PublicError('Rental identity or rate changed');
      const at = addressSchema.safeParse(vm);
      if (at.success) {
        // A container can be running before the SSH port mapping is assigned.
        if (!portNumberSchema.safeParse(sshPort(at.data)).success)
          return connect(instance, until, host, attached);
        const ssh = sshTarget(vm, directory);
        try {
          io.exec('ssh', [...ssh, 'true'], 10_000);
          return ssh;
        } catch (error) {
          const denied = z
            .object({ stderr: z.instanceof(Buffer) })
            .safeParse(error);
          // Some containers do not import account keys until explicitly attached.
          if (
            host === 'container' &&
            !attached &&
            denied.success &&
            denied.data.stderr.includes('Permission denied')
          ) {
            const publicKey = io
              .exec(
                'ssh-keygen',
                ['-y', '-P', '', '-f', nodePath.join(directory, 'identity')],
                10_000,
              )
              .toString()
              .trim();
            await provider.attach(instance, publicKey);
            return connect(instance, until, host, true);
          }
        }
      }
    }
    return connect(instance, until, host, attached);
  }
  return connect;
}
