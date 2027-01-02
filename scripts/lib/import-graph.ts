/**
 * The file walk, import parser and import resolution the import-graph scripts
 * share, so no two of them disagree on what a file imports or where an import
 * lands. Every path is relative to the working directory, which is the
 * repository root or a test's tree.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

export const SOURCE = /\.tsx?$/;

/** Every `.ts`/`.tsx` file under `directory`, at any depth. */
export const walk = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && SOURCE.test(entry.name))
    .map((entry) =>
      path.relative(process.cwd(), path.join(entry.parentPath, entry.name)),
    );

export const subdirectories = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

/**
 * Every source file of the apps under `src/` and of the routers: the sites'
 * `app/` and the Workers' directories.
 */
export const appFiles = (): string[] => [
  ...walk('src'),
  ...subdirectories('sites').flatMap((site) =>
    walk(path.join('sites', site, 'app')),
  ),
  ...(existsSync('backends') ? walk('backends') : []),
];

/**
 * The path a specifier names, before an extension or `index.ts` is tried; a
 * package specifier names none.
 */
export function resolveImport(
  from: string,
  specifier: string,
): string | undefined {
  if (specifier.startsWith('@/')) return path.join('src', specifier.slice(2));
  if (specifier.startsWith('.')) {
    return path.join(path.dirname(from), specifier);
  }
  return undefined;
}

/** Every path that would answer an import of `base`, the one that wins first. */
export function importCandidates(base: string): string[] {
  const stem = base.replace(SOURCE, '');
  return [base, `${stem}.ts`, `${stem}.tsx`, path.join(stem, 'index.ts')];
}

/** The source file a resolved path loads, if it exists. */
export const sourceFile = (base: string): string | undefined =>
  importCandidates(base).find(
    (candidate) => SOURCE.test(candidate) && existsSync(candidate),
  );

type ParsedModule = {
  /** The directive prologue: `use client` and its like. */
  directives: string[];
  /** What it loads when it runs, as written: a type-only import is erased. */
  specifiers: string[];
  /** Those of `specifiers` that an `import()` alone names, loaded once it is called. */
  later: string[];
  /** Whether some `import()` names its module by an expression. */
  computedImport: boolean;
};

const parsed = new Map<string, ParsedModule>();

/** Reads a TypeScript or JavaScript file's directives and imports, once. */
export function parseModule(file: string): ParsedModule {
  const cached = parsed.get(file);
  if (cached !== undefined) return cached;
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const directives: string[] = [];
  for (const statement of source.statements) {
    if (
      !ts.isExpressionStatement(statement) ||
      !ts.isStringLiteral(statement.expression)
    ) {
      break;
    }
    directives.push(statement.expression.text);
  }
  const specifiers: string[] = [];
  for (const statement of source.statements) {
    const value = ts.isImportDeclaration(statement)
      ? statement.importClause?.isTypeOnly !== true
      : ts.isExportDeclaration(statement) && !statement.isTypeOnly;
    const specifier =
      ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)
        ? statement.moduleSpecifier
        : undefined;
    if (value && specifier !== undefined && ts.isStringLiteral(specifier)) {
      specifiers.push(specifier.text);
    }
  }
  const atOnce = new Set(specifiers);
  const later = new Set<string>();
  let computedImport = false;
  const findDynamic = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword
    ) {
      const [argument] = node.arguments;
      if (argument !== undefined && ts.isStringLiteralLike(argument)) {
        specifiers.push(argument.text);
        if (!atOnce.has(argument.text)) later.add(argument.text);
      } else {
        computedImport = true;
      }
    }
    ts.forEachChild(node, findDynamic);
  };
  findDynamic(source);

  const result = { directives, specifiers, later: [...later], computedImport };
  parsed.set(file, result);
  return result;
}
