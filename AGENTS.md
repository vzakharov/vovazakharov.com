# Codex session costs and human work estimates

These instructions apply only to Codex. Claude Code has its own cost hook.

At the start of work, check for this thread's usage export. In local Codex,
match the rollout by thread ID under `$CODEX_HOME/sessions` (default
`~/.codex/sessions`). Keep raw exports out of git.

Give every thread, including questions and subagent tasks, a conventional
commit subject of at most 72 characters and a
[human work estimate](.claude/rules/costs-estimates.md). Use one part per role
and grade, with the hours a person would need and a reason for that staffing.
Use the repository's specialist roles where applicable. Size the task once
its scope is clear and revise it when the scope changes. Keep delegated work
in the corresponding thread only.

Before handoff, follow the [Codex import guide](.claude/rules/costs-codex-import.md).
Preview one complete export per thread.

```sh
python3 .claude/costs/import_codex.py "$export_path" \
  --branch "$work_branch" --pr "$pr_number" --subject "$subject" \
  --part "$hours" "$grade" "$role" "$why"
```

Repeat `--part` for the whole estimate. Omit `--pr` if there is no PR. Check
the thread, model, totals, subject, parts, operator words and branch lines.
When writes are allowed, repeat with `--append` to update `origin/cost-ledger`.
Use the actual work branch and reuse the same thread ID and branch on later
turns. Report the cost and work estimate at handoff.

If usage counters are unavailable or the write fails, say so at handoff and
include the branch, PR when known, subject and human work estimate. Never
pass transcript estimates to the importer as measured usage.
