# The mushroom meadow

**Vet skips the game's tests — every layer's, its `scripts/` aside; a branch
that changes the game runs them.** They simulate the game across every screen it
fits and take over half an hour, so `scripts/vet-test.sh` leaves them out unless
asked — and nothing else asks, though the bare vet run says how many the branch
can affect. Run `VET_MEADOW=1 ./scripts/vet.sh` at a milestone, `/finalize`
included — it shards them across GitHub's runners — or `pnpm test:meadow` alone.
A change to anything those tests import from outside the app
(`src/kernel/shared/`, `package.json`) counts as changing the game.
