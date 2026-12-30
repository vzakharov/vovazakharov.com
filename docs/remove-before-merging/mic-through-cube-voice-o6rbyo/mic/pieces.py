"""The noisy clip judged in 7-second pieces, so one bad stretch cannot sink the rest."""

import numpy as np
from faster_whisper import WhisperModel
from scipy.io import wavfile
from scipy.signal import resample_poly

M = "/tmp/claude-0/s/233858509174/scratchpad/mic"
model = WhisperModel(f"{M}/models/turbo", device="cpu", compute_type="int8", cpu_threads=4)
for key in ("original", "A-curves", "B-net"):
    if key == "original":
        x = wavfile.read(f"{M}/in/muthur.wav")[1].astype(np.float32) / 32768
    else:
        x = resample_poly(np.fromfile(f"{M}/out/muthur-{key}.f32", np.float32), 2, 3).astype(np.float32)
    said = []
    for at in range(0, 21, 7):
        parts, _ = model.transcribe(x[at * 16000 : (at + 7) * 16000], language="ru", beam_size=5)
        said.append(" ".join(p.text.strip() for p in parts))
    print(f"{key}: {' | '.join(said)}")
