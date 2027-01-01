import type { Rule } from 'eslint';
import type * as ESTree from 'estree';
import path from 'node:path';

import { isPublicApi, TEST_API } from '../masd-graph';

// The convention this holds, and its reasons, are `.claude/rules/barrels.md`.

function belongs(statement: ESTree.Program['body'][number]): boolean {
  if (statement.type === 'ExportNamedDeclaration') {
    return Boolean(statement.source);
  }
  if (statement.type === 'ImportDeclaration') {
    return statement.specifiers.length === 0;
  }
  return statement.type === 'ExportAllDeclaration';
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
        'A barrel only re-exports. Move what this file declares into a module named for what it holds: in one of the slice’s segments (`model/`, `ui/`, `lib/` …), or beside the barrel where the folder is itself a segment of `shared` or `app`. Then hand it on with `export … from`; write an import exported again as one `export … from` too. See .claude/rules/barrels.md.',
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
