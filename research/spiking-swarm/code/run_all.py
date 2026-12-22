"""Run every experiment the paper quotes and gather the rows in results.jsonl.

Needs what requirements.txt pins, and downloads GPT-2 and WikiText-2 on the first
run. `report.py` then writes the paper's tables from results.jsonl.
argv: how many experiments to run at once, by default one per core.
"""

import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from masks import SHARES, mask_seeds

HERE = Path(__file__).parent
lost = "loss=.1 k=3"
swarms = {
    "nothing lost": ("", 3),
    "1 copy, steps": ("loss=.1", 5),
    "3 copies, steps": (lost, 5),
    "3 copies, steps, leak, homeostasis": (f"{lost} leak=.05 homeo=1", 3),
    "3 copies, totals": (f"{lost} total=1", 5),
    "3 copies, totals, newest from any": (f"{lost} total=1 newest=1", 5),
    "3 copies, totals, 30% dead": (f"{lost} total=1 dead=.3", 5),
    "3 copies, totals, 30% dead, homeostasis": (f"{lost} total=1 dead=.3 homeo=1", 5),
    "3 copies, totals, 30% dead, average survivors": (f"{lost} total=1 dead=.3 known=1", 5),
    "3 copies, totals, 30% dead, newest from any": (f"{lost} total=1 dead=.3 newest=1", 5),
}
runs = [["levels.py", "15"], ["chatter.py"], ["exact.py"]]
for name, (options, seeds) in swarms.items():
    runs += [["swarm.py", name, *options.split(), f"seed={s}"] for s in range(1, seeds + 1)]
for share in SHARES:
    runs += [["dead.py", str(share), str(s)] for s in mask_seeds(share)]
for share in (0.1, 0.3):
    runs += [["liars.py", str(share), str(s)] for s in range(1, 6)]
for script in ("relearn.py", "settled.py"):
    runs += [[script, str(s)] for s in range(1, 6)]
runs.append(["live.py"])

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
