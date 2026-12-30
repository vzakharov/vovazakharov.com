import { writeFileSync } from 'node:fs';
import nodePath from 'node:path';
import { z } from 'zod';

import { reaching } from '@/rental/scripts/lib/reach';
import { PublicError, type Runtime } from '@/rental/scripts/lib/runtime';
import type { Host, Vast } from '@/rental/scripts/lib/vast';

/** Where `gpu.sh` is, which `container.sh` sources. */
const RENTAL_SCRIPTS = nodePath.resolve(
  import.meta.dirname,
  '../../../rental/scripts',
);

/** What `desktop.sh` was doing when it failed, by the status it exits with. */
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

/**
 * The rented machine labelled `label`, from booting to flying. What comes back
 * is called with the instance and its flight, and resolves once the host page
 * renders there and a video frame of it has been encoded and decoded.
 */
export function desktop(
  io: Runtime,
  provider: Vast,
  directory: string,
  label: string,
) {
  const connect = reaching(io, provider, directory, label);

  return async (
    instance: number,
    deadline: number,
    origin: string,
    hostKey: string,
    host: Host,
    height: string,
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
        ...(host === 'container' ? ['-C', RENTAL_SCRIPTS, 'gpu.sh'] : []),
        '-C',
        directory,
        'hostkey',
      ],
      30_000,
    );
    const command = `set -eu; umask 077; cd "$(mktemp -d)"; tar xzf -; exec bash desktop.sh ${origin} ${host} ${height}`;
    const timeout = Math.min(540_000, deadline - io.now() - 300_000);
    if (timeout <= 0)
      throw new PublicError('Too little time to start the renderer');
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
      throw new PublicError(
        `Renderer startup failed${stage === undefined ? '' : ` while ${stage}`}. No second rental requested.`,
        { cause: error instanceof Error ? error : new Error(String(error)) },
      );
    }
  };
}
