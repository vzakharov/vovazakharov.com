"""Run every experiment the paper quotes and gather the rows in results.jsonl.

Needs what requirements.txt pins, and downloads Gemma 3 270M and WikiText-2 on
the first run. `report.py` then writes the paper's tables and plots from
results.jsonl. argv: how many experiments to run at once, by default one per
core; each takes one thread and about 2 GB of memory. Then, as `name=value`:

- only=wear,route  run those scripts alone, or those runs given the option of
                   that name; their rows replace the logged ones
- part=3/17        run every 17th experiment from the third, for one machine of
                   several, leaving the rows in the directory `out` names
- rows=DIR         run nothing; gather what the parts left under DIR
"""

import json
import os
import subprocess
import sys
import tempfile
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
RESULTS = HERE / "results.jsonl"
SEEDS = (1, 2, 3)
# Teams end so far apart from seed to seed that three do not tell one toll from the next.
TEAM_SEEDS = range(1, 7)
TOLLS = (0.3, 1, 3, 10)
SENTENCES = (
    "There's something inside me that when the lights go out and",
    "There's something inside me that makes me want to sing and",
    "There's something inside me that wants to run away and",
)
runs = [["quality.py"]]
runs += [["wear.py", f"who={w}", f"seed={s}"] for s in SEEDS for w in ("everyone", "podium", "winner", "scatter", "friends", "strangers")]
runs += [["wear.py", f"who={w}", "eta=.1", f"seed={s}"] for s in SEEDS for w in ("everyone", "strangers")]
runs += [["route.py", f"eta={eta}", f"seed={s}"] for s in SEEDS for eta in (0.1, 0.3)]
runs += [["route.py", "way=redrawn", f"seed={s}"] for s in SEEDS]
runs += [["wear.py", f"toll={c}", f"seed={s}"] for s in SEEDS for c in TOLLS]
runs += [["wear.py", f"who={w}", f"wins={k}", f"toll={c}", f"seed={s}"] for s in TEAM_SEEDS for c in (0, *TOLLS) for k in (0.5, 0.1) for w in ("friends", "strangers")]
runs += [["wear.py", "who=strangers", "wins=0.5", "looks=0", f"toll={c}", f"seed={s}"] for s in TEAM_SEEDS for c in TOLLS]
runs += [["wear.py", "widen=1", f"toll={c}", f"seed={s}"] for s in SEEDS for c in (0, *TOLLS)]
runs += [["wear.py", "widen=1", f"who={w}", "wins=0.5", f"toll={c}", f"seed={s}"] for s in TEAM_SEEDS for c in (0, *TOLLS) for w in ("friends", "strangers")]
runs += [["route.py", f"toll={c}", f"seed={s}"] for s in SEEDS for c in TOLLS]
runs += [["steer.py", "job=places", f"first={k}"] for k in range(0, 40, 10)]
runs += [["steer.py", "job=sentence", f"text={t}"] for t in SENTENCES]
runs += [["steer.py", "job=blind", "count=40", f"seed={s}"] for s in SEEDS]
runs += [["traffic.py", f"place={k}", f"need={need}"] for k in range(8) for need in (0.5, 1)]
runs += [["roads.py", f"place={k}"] for k in range(4)]
runs += [["endings.py", f"seed={s}"] for s in SEEDS]

opts = dict(a.split("=", 1) for a in sys.argv[1:] if "=" in a)
at_once = next((int(a) for a in sys.argv[1:] if a.isdigit()), os.cpu_count())
if opts.get("only"):
    only = {name.strip() for name in opts["only"].split(",")}
    names = lambda argv: {argv[0].removesuffix(".py"), *(a.split("=")[0] for a in argv[1:])}
    if unknown := only - set().union(*map(names, runs)):
        sys.exit(f"no such experiment: {', '.join(sorted(unknown))}")
    runs = [r for r in runs if names(r) & only]


def run(out):
    """Run this machine's part, each experiment's rows in a file of its own under `out`."""
    part, parts = map(int, opts.get("part", "1/1").split("/"))

    def go(job):
        i, argv = job
        env = dict(os.environ, OUT=f"{out}/{i:03d}.jsonl", T="1")
        done = subprocess.run([sys.executable, *argv], cwd=HERE, env=env, capture_output=True, text=True)
        print(f"[{i + 1}/{len(runs)}]", *argv, "" if done.returncode == 0 else "FAILED\n" + done.stderr, flush=True)
        print(done.stdout, flush=True)
        return done.returncode

    with ThreadPoolExecutor(at_once) as pool:
        return any(list(pool.map(go, list(enumerate(runs))[part - 1 :: parts])))


def experiment(row):
    return json.loads(row)["exp"]


def begun(row):
    """Whether it is the first of those a run logs as it goes on, or of a run that does not go on."""
    facts = json.loads(row)
    return facts.get("lap", facts.get("raced", 0)) == 0


def gather(rows):
    """Put the rows under `rows` where the logged ones of their experiments were."""
    files = sorted(Path(rows).rglob("*.jsonl"), key=lambda p: p.name)
    if len(files) != len(runs):
        sys.exit(f"{len(files)} of {len(runs)} experiments left rows under {rows}")
    new = [line for p in files for line in p.read_text().splitlines(keepends=True)]
    redone = {experiment(line) for line in new}
    old = RESULTS.read_text().splitlines(keepends=True)
    # `only` can pick some runs of an experiment, whose other rows would be lost here. Runs are
    # counted, not rows: how many a run on the same routes logs depends on when its time is up.
    counts = lambda lines: Counter(map(experiment, filter(begun, lines)))
    if short := [e for e, n in counts(old).items() if 0 < counts(new)[e] < n]:
        sys.exit(f"fewer runs than are logged for: {', '.join(sorted(short))}")
    # An experiment with no logged rows yet goes at the end.
    first = next((k for k, line in enumerate(old) if experiment(line) in redone), len(old))
    kept = [line for line in old if experiment(line) not in redone]
    RESULTS.write_text("".join(kept[:first] + new + kept[first:]))


if "part" in opts:
    out = Path(opts["out"]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    sys.exit(run(out))
if "rows" in opts:
    gather(opts["rows"])
else:
    with tempfile.TemporaryDirectory() as tmp:
        if run(tmp):
            sys.exit(1)
        gather(tmp)
