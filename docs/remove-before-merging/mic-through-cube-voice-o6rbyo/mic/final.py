"""Every version of a clip, rendered; then judged, `plain` ones only."""

import json
import subprocess
import sys

M = "/tmp/claude-0/s/233858509174/scratchpad/mic"
PLAIN = {"floor": 7, "seed": 1, "kind": "man",
         "over": {"hertz": 115, "tract": 1, "tempo": 1, "airy": 0.1, "unsteady": 0.3, "source": "throat"}}
WHO = lambda source, **over: {"floor": 55, "seed": 1, "over": {"tempo": 1, "airy": 0.1, "hertz": 115, "tract": 1, "source": source, **over}}

name = sys.argv[1]
phones = {how: json.load(open(f"{M}/{name}-{how}.phones.json")) for how in ("net", "rule")}
curves = f"{M}/{name}-A.json"
jobs = {
    "A-curves": dict(who=PLAIN, curves=curves),
    "A-20ms": dict(who=PLAIN, curves=f"{M}/{name}-A20.json"),
    "A-wide": dict(who=PLAIN, curves=f"{M}/{name}-Awide.json"),
    "A-child": dict(who={"floor": 7, "seed": 4, "kind": "child"}, curves=curves),
    "A-buzz": dict(who=WHO("buzz", hertz=70, tract=1.15), curves=curves),
    "A-whistle": dict(who=WHO("whistle"), curves=curves),
    "B-net": dict(who=PLAIN, phones=phones["net"]),
    "B-net-floor16": dict(who=PLAIN, phones=phones["net"], tongue=16),
    "B-net-floor30": dict(who=PLAIN, phones=phones["net"], tongue=30),
    "B-rule": dict(who=PLAIN, phones=phones["rule"]),
}
path = f"{M}/final-{name}.json"
json.dump([dict(out=f"{M}/out/{name}-{k}.f32", **v) for k, v in jobs.items()], open(path, "w"))
done = subprocess.run(["node", "--import", "tsx", "tmp/mic/render.ts", path], capture_output=True, text=True)
print(done.stdout or done.stderr[-1500:])
