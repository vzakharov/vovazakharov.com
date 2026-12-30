import { format } from 'prettier';

import type { Drawing, Inked } from '@/cube/shared/backend-protocol';

const penOf = ({ kind, ink }: Inked): string => `${kind}/${String(ink)}`;

/** `0xRRGGBB`, as the code writes a colour. */
const inkOf = (ink: number): string =>
  `0x${ink
    .toString(16)
    .padStart(6, '0')
    .replaceAll(/..(?!$)/g, '$&_')}`;

/** `name`, in kebab-case, as the code writes a constant. */
const constantOf = (name: string): string =>
  name.replaceAll('-', '_').toUpperCase();

/**
 * The module that holds the `drawing` a creature called `name` climbs out of:
 * its lines in the order they were drawn, each by the name `parts` has for it,
 * or its number where that has none, until whoever makes the creature says what
 * it draws.
 */
export async function drawnFile(
  name: string,
  drawing: Drawing,
  parts: readonly string[] = [],
): Promise<string> {
  const pens = [
    ...new Map(drawing.map((line) => [penOf(line), line])).values(),
  ];
  const penNamed = (line: Inked): string =>
    `PEN_${String(1 + pens.findIndex((pen) => penOf(pen) === penOf(line)))}`;
  const inks = pens.map(
    (pen) =>
      `const ${penNamed(pen)} = { kind: '${pen.kind}', ink: ${inkOf(pen.ink)} } as const;`,
  );
  const lines = drawing.map((line, nth) => {
    const part = parts[nth] ?? `line-${String(nth)}`;
    return `'${part}': { ...${penNamed(line)}, points: [${line.points.join(', ')}] },`;
  });
  const code = `import type { Drawn } from '../model/drawn';

${inks.join('\n')}

/** What \`${name}\` climbs out of. */
export const ${constantOf(name)} = {
${lines.join('\n')}
} satisfies Drawn;
`;
  return format(code, { parser: 'typescript', singleQuote: true });
}
