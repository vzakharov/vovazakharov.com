import type { Rule } from 'eslint';
import type * as ts from 'typescript';

import { hasTypeServices } from './type-services';

// A zod schema, the type read off it and a constant list of its values are often
// declared side by side, so each takes a shape of its own: `strokeSchema`,
// `Stroke`, `STROKES`. The schema is told by its type, since one built with
// `.extend`, `composeSchemas` or drizzle's `createSelectSchema` has nothing in
// its initializer that names zod. Parameters and destructured names are left to
// their role, and a function returning a schema may end in `Schema` too.

const SCHEMA_NAME = /^(?:schema|[a-z][\dA-Za-z]*Schema)$/;

const isSchema = (type: ts.Type): boolean =>
  type.getProperty('_zod') !== undefined &&
  type.getProperty('safeParse') !== undefined;

/** `CARRIED_PEN`, `CarriedPen` and `CarriedPenSchema` all give `carriedPenSchema`. */
function schemaNameFor(name: string): string {
  const words = /[a-z]/.test(name)
    ? name.replace(/Schema$/, '')
    : name
        .toLowerCase()
        .replaceAll(/_+([\da-z])/g, (_, first: string) => first.toUpperCase());
  return `${words.charAt(0).toLowerCase()}${words.slice(1)}Schema`;
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Require a variable holding a zod schema to be named in camelCase ending in `Schema` (type-aware)',
    },
    schema: [],
    messages: {
      name: '`{{name}}` holds a zod schema, so name it `{{proposed}}`: camelCase ending in `Schema`, which leaves the plain name to its type.',
    },
  },

  create(context) {
    const services: unknown = context.sourceCode.parserServices;
    if (!hasTypeServices(services)) return {};

    return {
      VariableDeclarator({ id }) {
        if (id.type !== 'Identifier' || SCHEMA_NAME.test(id.name)) return;
        if (!isSchema(services.getTypeAtLocation(id))) return;
        const { name } = id;
        context.report({
          node: id,
          messageId: 'name',
          data: { name, proposed: schemaNameFor(name) },
        });
      },
    };
  },
};

export default rule;
