"""judge.py's scores without its retries, the original heard once: `score.py <clip> <threads> <version>...`"""
import difflib, re, sys
from pathlib import Path
import numpy as np
from faster_whisper import WhisperModel
from scipy.signal import resample_poly
import analyse as an

M = an.SCRATCH
clip, threads, *keys = sys.argv[1:]
model = WhisperModel(str(M / "models/turbo"), device="cpu", compute_type="int8", cpu_threads=int(threads))
bare = lambda t: re.findall(r"\w+", t.lower().replace("ё", "е"))
truth = (M / f"{clip}.truth").read_text()
for key in keys:
    audio = resample_poly(np.fromfile(M / "out" / f"{clip}-{key}.f32", np.float32), 2, 3).astype(np.float32)
    parts, _ = model.transcribe(audio, language="ru", beam_size=5, temperature=0, condition_on_previous_text=False, max_new_tokens=130)
    said = " ".join(p.text.strip() for p in parts)
    same = sum(b.size for b in difflib.SequenceMatcher(None, bare(truth), bare(said), autojunk=False).get_matching_blocks())
    x, y = "".join(bare(truth)), "".join(bare(said))
    row = list(range(len(y) + 1))
    for n, c in enumerate(x, 1):
        diag, row[0] = row[0], n
        for m, d in enumerate(y, 1):
            diag, row[m] = row[m], min(row[m] + 1, row[m - 1] + 1, diag + (c != d))
    print(f"{key:22} words {same:2}/{len(bare(truth))} letters {max(0, 1 - row[-1] / len(x)):4.0%}  {said}", flush=True)
