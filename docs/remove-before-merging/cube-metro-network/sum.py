# Sums up what walk.ts printed: python3 <this> ways|sizes <file>…
import json, math, sys
RUN, WALK = 0.7, 0.28  # rooms a second, as src/cube/shared/lib/body.ts has them
mode, files = sys.argv[1], sys.argv[2:]
rows = [json.loads(line) for f in files for line in open(f)]
at = lambda a, p: sorted(a)[min(len(a) - 1, int(p * len(a)))]
minutes = lambda steps, pace: "never" if steps == math.inf else f"{steps / pace / 60:.1f}"
def told(name, steps):
    cuts = [at(steps, p) for p in (0.1, 0.25, 0.5, 0.75, 0.9)]
    print(f"{name:22} steps, half out by {cuts[2]}; minutes running, 10/25/50/75/90% out by:", *[minutes(c, RUN) for c in cuts], "; walking, half:", minutes(cuts[2], WALK))
print(len(rows), "starts")
if mode == "ways":
    k = max((key for r in rows for key in r["heads"]), key=int)
    told("knows the way", [r["knows"] for r in rows])
    for who in ("heads", "wanders"):
        told(who, [r[who][k]["trodden"] if k in r[who] else math.inf for r in rows])
    told("blind", [r["blind"].get("out", math.inf) for r in rows])
    loops = [r["hand"]["loop"] for r in rows if "loop" in r["hand"]]
    print("hand on the wall: out", sum("out" in r["hand"] for r in rows), "; caught in rounds of", at(loops, 0.5), "rooms, half of them")
else:
    for k in sorted({key for r in rows for key in r["heads"]}, key=int):
        out = [r["heads"][k] for r in rows if k in r["heads"]]
        told(f"{int(k) * 16} rooms, {int(k) * 80} m", [r["heads"][k]["trodden"] if k in r["heads"] else math.inf for r in rows])
        print(" " * 22, "steps retraced", round(sum(o["retraced"] for o in out) / sum(o["trodden"] for o in out), 2), "; dead ends, half under", at([o["dead"] for o in out], 0.5), "; doors gone through", at([o["doors"] for o in out], 0.5))
