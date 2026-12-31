import { z } from 'zod';

/** What the host tells its guests of its own work, once a second. */
export const hostStatsSchema = z.object({
  fps: z.number(),
  capture: z.number().optional(),
  encoded: z.number().optional(),
  sent: z.number().optional(),
  mbps: z.number().optional(),
  targetMbps: z.number().optional(),
  limit: z.string().max(32).optional(),
  encoder: z.string().max(80).optional(),
});
export type HostStats = z.infer<typeof hostStatsSchema>;

/** Separate severe delivery gaps from a slow host or local compositor. */
export function playbackGap(
  host: HostStats | undefined,
  displayed: number,
  dropped: number,
) {
  const sent = host?.sent;
  return (
    host?.targetMbps !== undefined &&
    sent !== undefined &&
    sent >= 20 &&
    displayed + dropped < sent * 0.6
  );
}

// The optional counters vary by browser. Never turn missing samples into zero.
const countersSchema = z.object({
  id: z.string(),
  timestamp: z.number(),
  kind: z.literal('video'),
  type: z.enum(['inbound-rtp', 'outbound-rtp']),
  framesEncoded: z.number().optional(),
  framesSent: z.number().optional(),
  framesReceived: z.number().optional(),
  framesDecoded: z.number().optional(),
  bytesSent: z.number().optional(),
  packetsLost: z.number().optional(),
  encoderImplementation: z.string().optional(),
  qualityLimitationReason: z.string().optional(),
});
type Counters = z.infer<typeof countersSchema>;

/**
 * What happened per second between two samples of the same stream, or nothing
 * where they are too far apart, or not of one stream.
 */
export function rates(prev: Counters | undefined, next: Counters) {
  if (
    prev?.id !== next.id ||
    next.timestamp <= prev.timestamp ||
    next.timestamp - prev.timestamp > 2500
  )
    return {};
  const seconds = (next.timestamp - prev.timestamp) / 1000;
  function rate(current?: number, last?: number, scale = 1) {
    if (current === undefined || last === undefined || current < last) return;
    return Math.round(((current - last) * scale) / seconds);
  }
  const kbps = rate(next.bytesSent, prev.bytesSent, 0.008);
  return {
    encoded: rate(next.framesEncoded, prev.framesEncoded),
    sent: rate(next.framesSent, prev.framesSent),
    received: rate(next.framesReceived, prev.framesReceived),
    decoded: rate(next.framesDecoded, prev.framesDecoded),
    lost: rate(next.packetsLost, prev.packetsLost),
    mbps: kbps === undefined ? undefined : kbps / 1000,
    encoder: next.encoderImplementation?.slice(0, 80),
    limit: next.qualityLimitationReason,
  };
}

/** Samples a connection's video, each call answering the rates since the last. */
export function videoRates(
  peer: RTCPeerConnection,
  direction: Counters['type'],
) {
  let previous: Counters | undefined;
  return async () => {
    const report = await peer.getStats();
    for (const entry of report.values()) {
      const parsed = countersSchema.safeParse(entry);
      if (!parsed.success || parsed.data.type !== direction) continue;
      const sample = rates(previous, parsed.data);
      previous = parsed.data;
      return sample;
    }
    return {};
  };
}
