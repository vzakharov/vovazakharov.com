> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# One name shape for zod schemas: `fooSchema`

Every variable holding a zod schema is named in camelCase ending in `Schema`,
and the type read off it keeps the plain name:

```ts
const strokeSchema = withInkSchema.extend({ … });
type Stroke = z.infer<typeof strokeSchema>;
```

A new lint rule, `vova/schema-name`, holds it.

## Why this one

**The repo has 318 module-level schemas**, counted by type rather than by
spelling, plus 8 inside functions:

| Shape       | Count | Mostly in                        |
| ----------- | ----- | -------------------------------- |
| `FOO`       | 106   | `cube`, `cube-backend`           |
| `Foo`       | 100   | `mushrooms`, `board`, `scene`    |
| `fooSchema` | 65    | `music`, `unsquatted`, `blog`    |
| `foo`       | 36    | `island-backend`, `island`       |
| `FooSchema` | 11    | `mushrooms`, `origami`, `island` |

No shape has a majority, so any choice renames most of them: 261 for
`fooSchema`, 222 for `Foo`. Cost does not decide it.

**What others do.** Nobody has one answer, and zod itself declines to give one.

- zod's docs state no convention. Their API page mixes about 80 `Foo`, 110 plain
  camelCase and 9 `fooSchema`; the basics page pairs `Player` with
  `type Player`.
- valibot documents two, and recommends neither over the other. Sharing one name
  is shorter, but can clash with other classes and types and has no room for
  separate input and output types. Suffixes work in every case.
- In the files sampled, the Vercel AI SDK uses `fooSchema` throughout and
  cal.com mostly. The MCP TypeScript SDK uses `FooSchema`. OpenAI's agents SDK
  is mostly `Foo`, and Documenso uses `ZFoo`.
- `eslint-plugin-zod` has a naming rule in its recommended set, with the suffix
  `Schema` as its default.
- None of them uses `FOO` as its convention.

**How each sits in this repo:**

- **`fooSchema` separates three things that are often declared together**: the
  schema, its type (`Foo`) and a constant list (`FOOS`). The type name is the
  schema's name without the suffix, so `z.infer` needs no invented second name.
- **`Foo` for both** is the shortest, and the closest rival. It loses because
  this repo already gives that name to other values: `Cubles` and `Sins` are
  React components in `cube` and `Controls` a value in `mushrooms`, where
  renaming the schemas would clash. `board` already has schemas called `Text`
  and `Image`, which hide the browser's own. An import of `Foo` also does not
  say whether it brings a value or a type.
- **`FOO`** reads as a plain constant. `TAXES` is a list of strings and `TAXED`
  is a schema, and only opening the file tells them apart.
- **`foo`** takes the name the parsed value wants:
  `const rental = rental.parse(…)` does not work.

## What the rule covers

- **Small schemas that only build bigger ones follow it too.** Whether a schema
  is a building block changes the day someone parses with it, and a checker
  cannot see the intent.
- **Every variable declaration**, at module level or inside a function, tests
  included. Plain `schema` is allowed, for a function that handles just one.
- **Not parameters or destructured names**, which are named for their role
  (`compose(base, extension)`), and not object keys, which can be data.
- **Only one direction.** A function that returns a schema may end in `Schema`,
  as `worldSchema` in `island` does.
- **Type names are not checked.** `z.infer` types keep the names they have.

**It tells a schema by its type, not its initializer.** 56 of the 326 do not
start with `z.`: they come from `.extend`, `.pick`, `composeSchemas` or
drizzle's `createSelectSchema`. `eslint-plugin-zod`'s rule reads the
initializer, and its default also skips codecs, so a house rule is worth its
file. Type information is already loaded for every linted file.

## Steps

1. **Re-check open branches**, then merge `main` in. On 25 Dec, five open PRs
   touch files this rename touches: #225 (18 files), #293 (4), #332 (3), #278
   (2), #249 (1). #332 is small and ready, so it is best merged first. For the
   others, whoever syncs the branch reruns the rename script on it.
2. **Write the rule**: `eslint/rules/schema-name.ts` with its test, listed in
   `eslint/rule-groups/vova.ts` and registered in `eslint.config.ts`. A schema
   is a type carrying both `_zod` and `safeParse`. The message proposes the new
   name; there is no autofix, because an exported name spans files.
3. **Rename with a script** in `tmp/`, through TypeScript's language service,
   which follows each symbol across files. It expands shorthand: `{ id }`
   becomes `{ id: idSchema }`, so the key stays. There are 15 such uses, in
   `island-backend` and `mushrooms`. The script is posted as a PR comment for
   the branches in step 1.
4. **Name one by hand.** `RENTAL` in `island-backend`'s room and `rental` in its
   `vast.ts` would both become `rentalSchema`, which `vova/no-export-namesake`
   rejects. The second becomes `vastRentalSchema`.
5. **Prove nothing but names moved**, before any formatting: compare each file's
   tokens before and after, allowing only the renamed identifiers and the
   expanded shorthand. No string, key or number may differ, and that is what
   keeps the wire, the database and the served pages as they are.
6. **Format and fix prose**: `eslint --fix` for import order, prettier, then the
   comments and docs that name a renamed schema, about 25 lines.
7. **Run the quality passes and the checks.** Longer names can wrap lines and
   push a file past the 400-line limit; such a file is split at a seam.

About 161 files change. It goes in one PR: the rule cannot be on while old names
remain, and splitting by app would need temporary exemptions.

**The commit type is `refactor:`**, which the deploy workflow does not publish.
That is right because no page changes, and step 5 is the evidence.

## DRY notes

- **Reused**: `hasTypeServices` from `eslint/rules/type-services.ts`, and the
  test setup the existing type-aware rules use.
- **Not shared**: the "is this a zod schema" test has one caller, so it stays in
  the rule's file.
- **Not reused**: `eslint-plugin-zod`, for the reason above.
- **No prose copy**: the rule's message states the convention, so `CLAUDE.md`
  gets no line repeating it.
- **The rename script is thrown away.** After this lands, the rule stops new
  cases one at a time.

## Open questions

Each has its recommendation already written in above.

1. **Which shape?**
   - a. `fooSchema`, type `Foo` _(recommended)_
   - b. `Foo` for both schema and type
   - c. `FOO`, type `Foo`
2. **Do building-block schemas follow the same rule?**
   - a. Yes _(recommended)_
   - b. No, only schemas that are exported or parsed with
