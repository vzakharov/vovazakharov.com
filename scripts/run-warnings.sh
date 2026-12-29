#!/bin/bash
# Prints the warnings this repository's own steps left on a GitHub run, which
# otherwise show only on the run's page. scripts/vet.sh prints them over its
# verdict, since a check that was skipped leaves the run green.
#
#   scripts/run-warnings.sh <owner>/<repo> <run id>
#
# A step leaves one by printing `::warning title=vet::<message>`. GitHub's own
# notices have no such title and stay out. What several jobs say alike is said
# once. Fails when GitHub cannot be asked.
set -euo pipefail

jobs=$(gh api "repos/$1/actions/runs/$2/jobs?per_page=100" --jq '.jobs[].id')
for job in $jobs; do
  gh api "repos/$1/check-runs/$job/annotations?per_page=100" \
    --jq '.[] | select(.title == "vet") | "warning: \(.message)"'
done | sort -u
