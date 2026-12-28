/** The sub-slices' check on the test code at the root of the unit holding them. */

import path from 'node:path';

import { TEST_API, TEST_FILE } from '../../../eslint/masd-graph.ts';
import {
  childOf,
  importedBy,
  sliceOf,
  unitsOf,
  within,
} from '../slice-graph.ts';

/** The slices and sub-slices of `files` that hold a sub-slice. */
const unitsCut = (files: readonly string[]): Set<string> =>
  new Set(
    files.flatMap((file) => {
      const slice = sliceOf(file);
      return slice === undefined ? [] : unitsOf(file, slice).slice(0, -1);
    }),
  );

/**
 * Test code at the root of a unit holding sub-slices that belongs in one of
 * them: every kit, and a test not about the unit as a whole. A test is when it
 * enters by one of the unit's own barrels or uses two or more of its parts.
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
    const parts = new Set(met.map((other) => childOf(other, unit) ?? unit));
    const isOfWhole = parts.has(unit) || parts.size > 1;
    if (isOfWhole) {
      return isKit
        ? [
            `${file}: a kit beside the sub-slices of "${path.basename(unit)}"; move it into the one it is about, whose ${TEST_API} hands it to the other tests`,
          ]
        : [];
    }
    const [part] = parts;
    const uses = isKit ? 'is used by' : 'covers';
    return [
      part === undefined
        ? `${file}: ${uses} nothing of "${path.basename(unit)}"; move it beside what it ${isKit ? 'serves' : 'covers'}`
        : `${file}: ${uses} its sub-slice "${path.basename(part)}" alone; move it in there`,
    ];
  });
}
