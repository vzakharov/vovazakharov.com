import type { Line as Said, Uttered } from '@/sound/shared/speech';

/** A word as it is written and as it sounds. */
export type Word = { spelling: string; sounds: readonly Uttered[] };

/** What is heard, as this building says it. */
export type Line = Said & {
  /** Whether a chime rings before it, as before an announcement. */
  chime?: boolean;
};
