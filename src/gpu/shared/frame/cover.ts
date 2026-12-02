/// <reference types="@webgpu/types" />

import { beginRepeat, type Scissored, UNREPEATED } from './repeat';

type Covering = {
  /** Leaves what `into` holds for the pass to add to, rather than clearing. */
  keeps?: boolean;
  /** Where the GPU stamps the pass's start or end. */
  stamp?: GPURenderPassTimestampWrites;
  /** Which of its stage's encodings the pass is, `into` being that size. */
  scissored?: Scissored;
};

/**
 * Records one pass of `pipeline`, reading `group`, over the whole of `into`:
 * three vertices, which `COVER`'s `vertexMain` turns into one triangle over
 * the screen.
 */
export function cover(
  encoder: GPUCommandEncoder,
  pipeline: GPURenderPipeline,
  group: GPUBindGroup,
  into: GPUTextureView,
  { keeps = false, stamp, scissored }: Covering = {},
): void {
  const pass = beginRepeat(
    encoder,
    {
      colorAttachments: [
        { view: into, loadOp: keeps ? 'load' : 'clear', storeOp: 'store' },
      ],
      ...(stamp === undefined ? {} : { timestampWrites: stamp }),
    },
    scissored?.repeat ?? UNREPEATED,
    scissored ?? { width: 1, height: 1 },
  );
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, group);
  pass.draw(3);
  pass.end();
}
