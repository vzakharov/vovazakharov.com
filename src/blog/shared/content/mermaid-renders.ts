import { GENERATED_DIR } from '@/kernel/shared/config/index.node-safe';

import type { ColorScheme } from './color-schemes.ts';

/** Where the renders live, relative to `public/` — under the directory a source walk skips. */
export const MERMAID_DIR = `${GENERATED_DIR}/mermaid`;

/** The render's file name inside {@link MERMAID_DIR}. */
export function mermaidFileName(hash: string, theme: ColorScheme): string {
  return `${hash}.${theme}.svg`;
}
