"""What a Russian recogniser makes of each file: how many of the words survive."""

import difflib
import re
import sys

import numpy as np
from faster_whisper import WhisperModel
from scipy.io import wavfile
from scipy.signal import resample_poly

SCRATCH = "/tmp/claude-0/s/233858509174/scratchpad/mic"
model = WhisperModel(f"{SCRATCH}/models/turbo", device="cpu", compute_type="int8", cpu_threads=2)


def words(path):
    if path.endswith(".f32"):
        audio = resample_poly(np.fromfile(path, np.float32), 2, 3).astype(np.float32)
    else:
        audio = wavfile.read(path)[1].astype(np.float32) / 32768
    parts, _ = model.transcribe(audio, language="ru", beam_size=5, condition_on_previous_text=False)
    return " ".join(p.text.strip() for p in parts)


bare = lambda text: re.findall(r"\w+", text.lower().replace("ё", "е"))
truth = words(sys.argv[1])
print("ORIGINAL:", truth)
for path in sys.argv[2:]:
    said = words(path)
    same = sum(b.size for b in difflib.SequenceMatcher(None, bare(truth), bare(said), autojunk=False).get_matching_blocks())
    letters = lambda text: "".join(bare(text))
    x, y = letters(truth), letters(said)
    row = list(range(len(y) + 1))
    for n, c in enumerate(x, 1):
        diag, row[0] = row[0], n
        for m, d in enumerate(y, 1):
            diag, row[m] = row[m], min(row[m] + 1, row[m - 1] + 1, diag + (c != d))
    close = max(0, 1 - row[-1] / len(x))
    print(f"\n{path.split('/')[-1]}: words {same}/{len(bare(truth))}, letters {close:.0%}\n  {said}")
