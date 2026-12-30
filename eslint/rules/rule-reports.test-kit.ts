import * as parser from '@typescript-eslint/parser';
import { Linter, type Rule } from 'eslint';
import assert from 'node:assert/strict';
import type ts from 'typescript';

/** A flat config running `vova/<name>` alone, type-aware when given `programs`. */
export const ruleConfig = (
  name: string,
  rule: Rule.RuleModule,
  programs?: ts.Program[],
): Linter.Config[] => [
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser, parserOptions: programs ? { programs } : {} },
    plugins: { vova: { rules: { [name]: rule } } },
    rules: { [`vova/${name}`]: 'error' },
  },
];

type ReporterOptions = {
  /** The directory the rule takes for the repository's root. */
  cwd?: string;
  /** What a type-aware rule reads; the linted file is one of theirs. */
  programs?: ts.Program[];
};

/**
 * The messages `rule` reports on `code` as `file`. Any other report, a parse
 * error included, fails the test.
 */
export function reporter(
  name: string,
  rule: Rule.RuleModule,
  { cwd, programs }: ReporterOptions = {},
): (code: string, file?: string) => string[] {
  const linter = new Linter({ configType: 'flat', cwd });
  const config = ruleConfig(name, rule, programs);
  return (code, file = 'fixture.ts') =>
    linter.verify(code, config, file).map(({ message, ruleId }) => {
      assert.equal(ruleId, `vova/${name}`, message);
      return message;
    });
}
