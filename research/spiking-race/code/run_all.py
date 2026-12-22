"""Run every experiment the paper quotes and gather the rows in results.jsonl.

Needs what requirements.txt pins, and downloads Gemma 3 270M and WikiText-2 on
the first run. `report.py` then writes the paper's tables and plots from
results.jsonl. argv: how many experiments to run at once, by default one per
core; each takes one thread and about 2 GB of memory.
"""

import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
SEEDS = (1, 2, 3)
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
runs += [["steer.py", "job=places", f"first={k}"] for k in range(0, 40, 10)]
runs += [["steer.py", "job=sentence", f"text={t}"] for t in SENTENCES]
runs += [["steer.py", "job=blind", "count=40", f"seed={s}"] for s in SEEDS]
runs += [["traffic.py", f"place={k}", f"need={need}"] for k in range(8) for need in (0.5, 1)]
runs += [["roads.py", f"place={k}"] for k in range(4)]
runs += [["endings.py", f"seed={s}"] for s in SEEDS]

with tempfile.TemporaryDirectory() as tmp:

    def go(job):
        i, argv = job
        env = dict(os.environ, OUT=f"{tmp}/{i:03d}.jsonl", T="1")
        done = subprocess.run([sys.executable, *argv], cwd=HERE, env=env, capture_output=True, text=True)
        print(f"[{i + 1}/{len(runs)}]", *argv, "" if done.returncode == 0 else "FAILED\n" + done.stderr, flush=True)
        print(done.stdout, flush=True)
        return done.returncode

    with ThreadPoolExecutor(int(sys.argv[1]) if len(sys.argv) > 1 else os.cpu_count()) as pool:
        failed = any(list(pool.map(go, enumerate(runs))))
    if not failed:
        rows = "".join(p.read_text() for p in sorted(Path(tmp).glob("*.jsonl")))
        (HERE / "results.jsonl").write_text(rows)
sys.exit(failed)
