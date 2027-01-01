import type { Rule } from 'eslint';
import type * as ESTree from 'estree';
import path from 'node:path';

import { isPublicApi, TEST_API } from '../masd-graph';

// The convention this holds, and its reasons, are `.claude/rules/barrels.md`.
// Outside `src/` an `index.ts` is its folder's main module rather than a public
// API, so the rule stops at `src/`.

/**
 * Whether `statement` belongs in a barrel: an `export … from`, or a bare import,
 * which declares nothing and whose effect no export could hand on.
 */
function belongs(statement: ESTree.Program['body'][number]): boolean {
  switch (statement.type) {
    case 'ExportAllDeclaration': {
      return true;
    }
    case 'ExportNamedDeclaration': {
      return statement.source != null;
    }
    case 'ImportDeclaration': {
      return statement.specifiers.length === 0;
    }
    default: {
      return false;
    }
  }
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require a barrel under src/ to hold nothing but `export … from` and bare imports',
    },
    schema: [],
    messages: {
      ownCode:
        'A barrel only re-exports. Move what this file declares into a module beside it, named for what it holds, and hand it on with `export … from`; write an import exported again as one `export … from` too. See .claude/rules/barrels.md.',
    },
  },

  create(context) {
    const fromSrc = path.relative(
      path.join(context.cwd, 'src'),
      context.filename,
    );
    if (
      fromSrc.startsWith('..') ||
      !(
        isPublicApi(context.filename) ||
        path.basename(context.filename) === TEST_API
      )
    ) {
      return {};
    }

    return {
      Program(program) {
        // One report a file: the fix is one move, however much there is to move.
        const own = program.body.find((statement) => !belongs(statement));
        if (own !== undefined) {
          context.report({ node: own, messageId: 'ownCode' });
        }
      },
    };
  },
};

export default rule;
