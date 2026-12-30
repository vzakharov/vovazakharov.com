"""The listening page: every version of both clips, the sound inside the file."""

import base64
import subprocess
from html import escape
from pathlib import Path

M = Path("/tmp/claude-0/s/233858509174/scratchpad/mic")
CLIPS = {
    "coding": ("Clean clip", "Recorded with little background noise."),
    "muthur": ("Noisy clip", "Recorded with a lot of background noise."),
}
VERSIONS = [
    ("original", "You", "The recording after noise removal, which is what every version below was given."),
    ("A-curves", "A. Curves", "Your pitch and mouth shape measured 100 times a second and replayed by the cube's mouth."),
    ("B-net", "B. Sounds, by neural net", "A net names each sound; the cube says it with your pitch, length and loudness."),
    ("B-rule", "B. Sounds, by plain rules", "The same without a net: each moment becomes the nearest sound in the cube's table."),
    ("B-net-floor16", "B on floor 16", "The neural version through that floor's accent."),
    ("B-net-floor30", "B on floor 30", "The neural version in the floor's own language."),
    ("A-child", "A as a child", "The same curves in a smaller throat."),
    ("A-buzz", "A as a buzzer", "The same curves below floor 49."),
    ("A-whistle", "A as a whistle", "Three pure tones on your resonances. Play it, then play the original, then play it again."),
]


def mp3(source, target):
    kind = ["-f", "f32le", "-ar", "24000", "-ac", "1"] if source.suffix == ".f32" else []
    subprocess.run(["ffmpeg", "-v", "error", "-y", *kind, "-i", str(source), "-af", "loudnorm=I=-18:TP=-2",
                    "-ar", "24000", "-b:a", "64k", str(target)], check=True)
    return base64.b64encode(target.read_bytes()).decode()


(M / "mp3").mkdir(exist_ok=True)
sections = []
for clip, (title, about) in CLIPS.items():
    rows = []
    for key, label, what in VERSIONS:
        source = M / "in" / f"{clip}.wav" if key == "original" else M / "out" / f"{clip}-{key}.f32"
        data = mp3(source, M / "mp3" / f"{clip}-{key}.mp3")
        rows.append(f'<li><h3>{escape(label)}</h3><p>{escape(what)}</p>'
                    f'<audio controls preload="metadata" src="data:audio/mpeg;base64,{data}"></audio></li>')
    sections.append(f"<section><h2>{escape(title)}</h2><p>{escape(about)}</p><ol>{''.join(rows)}</ol></section>")

(M / "mic-in-the-cube.html").write_text(f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Your voice through the cube's mouth</title>
<style>
:root{{color-scheme:light dark;--ink:light-dark(#1d2320,#e4e8e2);--soft:light-dark(#5b655f,#9aa59d);--line:light-dark(#d5dad3,#343b37);--ground:light-dark(#f6f7f3,#151917)}}
body{{margin:0;background:var(--ground);color:var(--ink);font:16px/1.5 system-ui,sans-serif}}
main{{max-width:44rem;margin:auto;padding:2rem 1rem 4rem}}
h1{{font-size:1.6rem;line-height:1.2;margin:0 0 .5rem}}h2{{font-size:1.2rem;margin:2.5rem 0 .25rem}}h3{{font-size:1rem;margin:0}}
p{{margin:0;color:var(--soft)}}ol{{list-style:none;padding:0;margin:1rem 0 0}}li{{border-top:1px solid var(--line);padding:.9rem 0}}
audio{{width:100%;margin-top:.6rem;display:block}}
</style><main><h1>Your voice through the cube's mouth</h1>
<p>Every version except your own is made from nothing but the cube's synthesizer.</p>{''.join(sections)}</main>
<script>document.addEventListener('play',e=>document.querySelectorAll('audio').forEach(a=>a!==e.target&&a.pause()),true)</script></html>""")
print(round((M / "mic-in-the-cube.html").stat().st_size / 1e6, 1), "MB")
