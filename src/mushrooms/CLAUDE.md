# The mushroom meadow

**Vet skips the game's tests — every layer's, its `scripts/` aside; a branch
that changes the game runs them.** They simulate the game across every screen it
fits and take over half an hour, so `scripts/vet-test.sh` leaves them out unless
asked — and nothing else asks. Run `VET_MEADOW=1 ./scripts/vet.sh` at a
milestone, `/finalize` included — it shards them across GitHub's runners — or
`pnpm test:meadow` alone. The bare vet run says how many of them the branch can
affect, a change outside the app (`src/kernel/shared/`, `package.json`)
included: any at all counts as changing the game.
