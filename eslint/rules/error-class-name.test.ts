import { Linter } from 'eslint';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import rule from './error-class-name';
import { ruleConfig } from './rule-reports.test-kit';

const CONFIG = ruleConfig('error-class-name', rule);

const linter = new Linter({ configType: 'flat' });

const reports = (code: string) =>
  linter.verify(code, CONFIG, 'error.ts').map(({ ruleId }) => ruleId);

const fixed = (code: string) =>
  linter.verifyAndFix(code, CONFIG, 'error.ts').output;

describe('error-class-name', () => {
  it('spares a constant named as its class', () => {
    assert.deepEqual(
      reports("const PricingError = errorClass('PricingError');"),
      [],
    );
  });

  it('spares a call of another function', () => {
    assert.deepEqual(reports("const PricingError = named('Other');"), []);
  });

  for (const [name, code] of [
    ['a different name', "const PricingError = errorClass('PriceError');"],
    ['a name known only at runtime', 'const PricingError = errorClass(name);'],
    ['no name at all', 'const PricingError = errorClass();'],
  ] as const) {
    it(`flags ${name}, and writes the constant's name in`, () => {
      assert.deepEqual(reports(code), ['vova/error-class-name']);
      assert.equal(
        fixed(code),
        "const PricingError = errorClass('PricingError');",
      );
    });
  }
});
