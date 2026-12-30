## Summary

**This is a plan, not code yet**: `docs/plans/rented-gpu-scripts.draft.do-not-implement.md`. Nothing has been rented for it.

- Our containers have no graphics card, so scripts that draw through Chromium do it in software: over a second a frame for the cube, and no word on what a real card would do. `pnpm on:gpu <script>` runs such a script with its browser on a rented vast.ai card, and in software when no card can be had or paid for.
- Only the browser moves to the rental. The script, the site and every key stay on the GitHub runner, joined to the browser over SSH, so the scripts themselves do not change. Tried in a container with a local SSH server standing in for the rental; not yet tried on a real one.
- Renting needs a monthly limit, enough credit and a card on offer. The limit starts at $0, so nothing rents until Vova sets it. Every run says what drew it, and why, if that was software.
- Adds `time:cube`, which times the cube's frames on the card, and fixes the 403 that stopped the first paid launch.

Three questions for Vova are at the end of the plan: how much a month, who may start a paid run, and what a timing run should do without a card.

## QA Checklist

- [ ] `fallback` — With the limit at $0, run `pnpm on:gpu scenes:cube`. It finishes in software, names SwiftShader first and last, says the limit is the reason, and leaves the pictures under `tmp/gpu/`.
- [ ] `check` — Dispatch `gpu-run.yml` in `check` mode. It reports whether credit can be read and a card is on offer, and rents nothing.
- [ ] `paid-run` — After Vova's yes, run `pnpm on:gpu time:cube`. It names an NVIDIA card, and Vast lists no machine afterwards.
- [ ] `rehearsal` — Run `pnpm on:gpu rehearse:tax`. It passes on the card; compare its time with the 31 minutes it took on a free runner.
- [ ] `cancelled` — Cancel a paid run midway. The machine is gone from Vast within the 30-minute limit.
- [ ] `island` — Launch an Island flight. It works as before.

| Item | Automatable | Covered? | Notes |
|------|-------------|----------|-------|
| `fallback` | integration | — | Decision tests with stand-ins for Vast, one per reason |
| `check` | manual-only | — | Live account and offers |
| `paid-run` | manual-only | — | Spends money |
| `rehearsal` | manual-only | — | Spends money |
| `cancelled` | manual-only | — | Live Worker alarm and rental; the alarm's logic is unit-testable |
| `island` | integration | — | The existing launcher tests, plus one for the 403 |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WLCYzyUHkpia9V1CjvTShm
