# Codex session costs

These instructions apply only to Codex. Claude Code has its own cost hook.

At the start of work, check for this thread's usage export. In local Codex,
match the rollout by thread ID under `$CODEX_HOME/sessions` (default
`~/.codex/sessions`). Keep raw exports out of git.

Before handing off, follow the [Codex import guide](.claude/rules/costs-codex-import.md).
Preview one complete export per thread, including each subagent thread.

```sh
python3 .claude/costs/import_codex.py "$export_path" --branch "$work_branch" --pr "$pr_number"
```

Use the actual work branch and omit `--pr` if there is no PR. Check the thread,
model and totals. When writes are allowed, repeat with `--append` to update
`origin/cost-ledger`. Reuse the same thread ID and branch on later turns.

If usage counters are unavailable or the write fails, say so at handoff and
include the branch and PR when known. Never pass transcript estimates to the
importer as measured usage.

For a read-only cost report, run `python3 .claude/costs/codex_usage.py`.
When asked for an estimate without counters, use the
[Codex history replay](.claude/costs/replay/README.md) from a trusted checkout.
Report the script's assumptions, coverage and figures. Keep the report local.
