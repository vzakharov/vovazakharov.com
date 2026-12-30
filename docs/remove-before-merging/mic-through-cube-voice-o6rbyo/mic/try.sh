#!/usr/bin/env bash
# Renders the named curve files in a plain throat and has the recogniser judge them.
set -euo pipefail
CLIP=$1; shift
M=/tmp/claude-0/s/233858509174/scratchpad/mic
cd /home/user/vovazakharov.com
python3 - "$@" <<'E'
import json, sys
M = '/tmp/claude-0/s/233858509174/scratchpad/mic'
flat = {"floor": 7, "seed": 1, "kind": "man",
        "over": {"hertz": 115, "tract": 1, "airy": .1, "unsteady": .3, "source": "throat"}}
json.dump([{"out": f"{M}/out/{n}.f32", "who": flat, "curves": f"{M}/{n}.json"} for n in sys.argv[1:]],
          open(f'{M}/j.json', 'w'))
E
node --import tsx tmp/mic/render.ts $M/j.json
$M/venv/bin/python tmp/mic/judge.py $M/in/$CLIP.wav $(printf "$M/out/%s.f32 " "$@")
