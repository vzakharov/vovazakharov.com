import { writeFileSync } from 'node:fs';
import { BlockList } from 'node:net';
import nodePath from 'node:path';
import { z } from 'zod';

import { FlightError, type Runtime } from './runtime.ts';
import { type Host, hourly, type Vast } from './vast.ts';

const stages = new Map([
  [40, 'installing packages or preparing the desktop'],
  [41, 'checking NVIDIA Vulkan support'],
  [42, 'preparing a sandboxed browser'],
  [43, 'starting the native sender'],
  [44, 'connecting the browser to the local video sender'],
  [45, 'capturing and decoding an H.264 frame'],
  [46, 'requesting a hardware WebGPU adapter'],
  [47, 'initializing the Island scene in Real mode'],
]);

const reserved = new BlockList();
for (const [network, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const)
  reserved.addSubnet(network, bits);

const address = z.object({
  public_ipaddr: z.ipv4().refine((ip) => !reserved.check(ip)),
  ports: z
    .object({
      '22/tcp': z.array(z.object({ HostPort: z.unknown() })).nullish(),
    })
    .nullish(),
  machine_dir_ssh_port: z.unknown().optional(),
});
const portNumber = z.coerce.number().int().min(1).max(65_535);

export function sshTarget(item: unknown, directory: string) {
  const { public_ipaddr, ports, machine_dir_ssh_port } = address.parse(item);
  const port = portNumber.parse(
    ports?.['22/tcp']?.[0]?.HostPort ?? machine_dir_ssh_port,
  );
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
    `root@${public_ipaddr}`,
  ];
}

export function desktop(
  io: Runtime,
  provider: Vast,
  directory: string,
  label: string,
) {
  async function connect(
    instance: number,
    until: number,
    host: Host,
    attached = false,
  ): Promise<string[]> {
    if (io.now() >= until)
      throw new FlightError('Desktop did not boot within 20 minutes');
    await io.sleep(10_000);
    const items = await provider.instances().catch(() => []);
    const vm = items.find((item) => item.id === instance);
    if (vm?.['actual_status'] === 'running') {
      if (vm.label !== label || !hourly.safeParse(vm['dph_total']).success)
        throw new FlightError('Rental identity or rate changed');
      if (address.safeParse(vm).success) {
        // A container can be running before the SSH port mapping is assigned.
        const target = address.parse(vm);
        const port =
          target.ports?.['22/tcp']?.[0]?.HostPort ??
          target.machine_dir_ssh_port;
        if (!portNumber.safeParse(port).success)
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

  return async (
    instance: number,
    deadline: number,
    origin: string,
    hostKey: string,
    host: Host,
  ) => {
    io.log('Waiting for the desktop and SSH');
    const ssh = await connect(instance, deadline - 600_000, host);
    io.log('Checking WebGPU and H.264 playback on the renderer');
    writeFileSync(nodePath.join(directory, 'hostkey'), hostKey, {
      mode: 0o600,
    });
    const bundle = io.exec(
      'tar',
      [
        '-czf',
        '-',
        '-C',
        nodePath.resolve(import.meta.dirname, '..'),
        'native.py',
        'sender.py',
        'peers.py',
        'desktop.sh',
        ...(host === 'container' ? ['container.sh'] : []),
        'out',
        '-C',
        directory,
        'hostkey',
      ],
      30_000,
    );
    const command = `set -eu; umask 077; cd "$(mktemp -d)"; tar xzf -; exec bash desktop.sh ${origin} ${host}`;
    const timeout = Math.min(540_000, deadline - io.now() - 300_000);
    if (timeout <= 0)
      throw new FlightError('Too little time to start the renderer');
    try {
      const result = io
        .exec('ssh', [...ssh, command], timeout, bundle)
        .toString()
        .trim();
      if (result === 'Video ready: h264_nvenc')
        io.log('NVENC video check passed');
      if (result === 'Video ready: libx264')
        io.log('Software H.264 video check passed');
    } catch (error) {
      const failure = z.object({ status: z.number() }).safeParse(error);
      const stage = failure.success
        ? stages.get(failure.data.status)
        : undefined;
      throw new FlightError(
        `Renderer startup failed${stage === undefined ? '' : ` while ${stage}`}. No second rental requested.`,
        { cause: error instanceof Error ? error : new Error(String(error)) },
      );
    }
  };
}
