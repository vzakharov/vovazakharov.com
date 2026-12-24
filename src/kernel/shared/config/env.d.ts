// So `site-config` can spell the variable as a property, which is load-bearing:
// the bundler inlines `process.env.NEXT_PUBLIC_SITE` by matching that exact
// member expression, and a bracketed or destructured read reaches the browser
// unsubstituted.

/* eslint-disable @typescript-eslint/consistent-type-definitions -- declaration
   merging into a library's own type is only expressible as an `interface`, so
   this augmentation cannot satisfy the project-wide preference for `type`.
   Permanent, and scoped to the one declaration that merges. */
declare namespace NodeJS {
  interface ProcessEnv {
    /** Which site is being built — one of `SITE_IDS`, checked at load. */
    NEXT_PUBLIC_SITE?: string;
    /** Set by `src/mushrooms/scripts/play-mushrooms.ts` for the build it plays. */
    NEXT_PUBLIC_MUSHROOM_PROBE?: string;
    /** The commit vovazakharov.com's build is of, set by its `next.config.ts`. */
    NEXT_PUBLIC_COMMIT?: string;
    /** The cube's Worker, set by `deploy.yml` and `preview.yml` for vova's build. */
    NEXT_PUBLIC_CUBE_BACKEND?: string;
    /** `words` has /cube call its rooms by words one can say, in place of `numbers`. */
    NEXT_PUBLIC_CUBE_ROOMS?: string;
    /**
     * What the repository's copy of the cube's ledger said when the build was
     * made, the JSON of `ENTRIES`; set by vova's `next.config.ts`.
     */
    NEXT_PUBLIC_CUBE_LEDGER?: string;
    /** `1` lists hidden documents under `next dev`; see `isListed`. */
    SHOW_HIDDEN?: string;
  }
}
