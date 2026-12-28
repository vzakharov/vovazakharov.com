/** @type {import('stylelint').Config} */
const config = {
  extends: ['stylelint-config-standard-scss'],
  // Build output and the scratch tree. Each app builds into its own directory,
  // hence the leading `**`; `tmp/` is where every dev artifact goes (CLAUDE.md),
  // including vet's own logs — nothing authored, nothing to lint.
  ignoreFiles: ['**/.next/**', '**/out/**', 'node_modules/**', 'tmp/**'],
  rules: {
    // Mantine ships as `@layer mantine`, so every unlayered rule in this tree
    // already outranks it whatever the specificity. An `!important` here can
    // only be fighting another rule of ours.
    'declaration-no-important': true,
    // CSS-module class and keyframe names are camelCase here, which the
    // standard config's kebab-case patterns reject.
    'selector-class-pattern': null,
    'keyframes-name-pattern': null,
    // CSS-modules syntax the standard config does not know about.
    'selector-pseudo-class-no-unknown': [
      true,
      { ignorePseudoClasses: ['global', 'local'] },
    ],
    'property-no-unknown': [true, { ignoreProperties: ['composes'] }],
  },
  overrides: [
    {
      files: ['**/*.module.scss'],
      rules: {
        // A descendant `*` reaches other components' markup, where it ties with
        // their own classes and import order picks the winner. `:where()` takes
        // its weight away; it leads the selector, since this reads one rule at
        // a time and cannot see what a nested `*` sits under.
        'selector-disallowed-list': [
          [/^(?!:where\().*(?:^|[^\s+>~] )\*/],
          {
            splitList: true,
            message:
              "A blanket `*` can beat another component's own style: write it flat, as `:where(.page) *`",
          },
        ],
      },
    },
  ],
};

export default config;
