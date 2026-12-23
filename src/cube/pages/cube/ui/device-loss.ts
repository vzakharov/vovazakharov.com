/// <reference types="@webgpu/types" />

/** Hands `onLost` the device's loss, unless the renderer itself destroyed it. */
export async function watchLoss(
  device: GPUDevice,
  onLost: (error: Error) => void,
): Promise<void> {
  const lost = await device.lost;
  if (lost.reason !== 'destroyed') {
    onLost(new Error(`WebGPU device lost: ${lost.message}`));
  }
}
