/**
 * The sub-slices' check on the test code beside them, at the root of the unit
 * that holds them: it is there for the unit as a whole, or it is a stray.
 */

import path from 'node:path';

import { TEST_FILE } from '../../../eslint/masd-graph.ts';
import { importedBy, sliceOf, unitsOf, within } from '../slice-graph.ts';

/** The unit's own child a file in it is under, or the unit where it is under none. */
const partOf = (file: string, unit: string): string => {
  const [first = '', ...rest] = path.relative(unit, file).split(path.sep);
  return rest.length === 0 ? unit : path.join(unit, first);
};

/** The folders holding a sub-slice, which `files` tell of. */
const unitsCut = (files: readonly string[]): Set<string> =>
  new Set(
    files.flatMap((file) => {
      const slice = sliceOf(file);
      return slice === undefined ? [] : unitsOf(file, slice).slice(0, -1);
    }),
  );

/**
 * Test code at the root of a unit holding sub-slices that is not about the
 * unit. A test is where it enters by one of the unit's own barrels, beside
 * which it then sits, or uses two of its parts or more; a kit, where two parts'
 * tests or more share it, or one at the root does, since no part may enter
 * another for a kit.
 */
export function strays(files: readonly string[]): string[] {
  const units = unitsCut(files);
  const tests = files.filter((file) => TEST_FILE.test(file));
  const imports = new Map(tests.map((file) => [file, importedBy(file)]));
  return tests.flatMap((file) => {
    const unit = path.dirname(file);
    if (!units.has(unit)) return [];
    const isKit = file.endsWith('.test-kit.ts');
    const met = isKit
      ? tests.filter((test) => imports.get(test)?.has(file) === true)
      : [...(imports.get(file) ?? [])].filter(
          (to) => within(to, unit) && !TEST_FILE.test(to),
        );
    const parts = new Set(met.map((other) => partOf(other, unit)));
    const isOfWhole = parts.has(unit) || parts.size > 1;
    if (isOfWhole) return [];
    const [part] = parts;
    const uses = isKit ? 'is used by' : 'covers';
    return [
      part === undefined
        ? `${file}: ${uses} nothing of "${path.basename(unit)}"; move it beside what it ${isKit ? 'serves' : 'covers'}`
        : `${file}: ${uses} its sub-slice "${path.basename(part)}" alone; move it in there`,
    ];
  });
}
