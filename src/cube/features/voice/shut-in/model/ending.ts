import { smoothstep } from '@/scene/shared/lib/ease';

/** How much of itself a voice of so many `seconds` still has at `t`: all of it, but for the last instant, by the end of which it is silent. */
export const untilOver = (t: number, seconds: number): number =>
  1 - smoothstep(seconds - 0.05, seconds - 0.01, t);
