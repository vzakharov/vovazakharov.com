"""The schema on a station's wall: schema.py <names.json> <out.png>, the lines about one town, straight, with their names."""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

WIDE, HIGH, K = 31, 17, 76  # corners across and down, and pixels between two
HEAD = 150
INK, PAPER = (30, 34, 36), (248, 247, 240)
COLOURS = ['#c9272d', '#0a6fb0', '#0f8f57', '#ef9312', '#7b3f98', '#8a5a2f', '#0aa3bf', '#e0609c', '#7aa11e', '#5d636b', '#163a70', '#c9ab00']
FONT = '/usr/share/fonts/opentype/inter/Inter-%s.otf'


def coloured(lines):
    """A colour for each line that no line sharing a corner with it has; a line that runs on through a gate keeps its own."""
    corners = [set(map(tuple, l['path'])) for l in lines]
    ends = [{tuple(l['path'][0]), tuple(l['path'][-1])} for l in lines]
    of = {}
    todo = sorted(range(len(lines)), key=lambda i: -len(lines[i]['path']))
    for i in todo:
        if i in of:
            continue
        run = [i]
        for j in run:
            for k in todo:
                # Lines that go on meet end to end at a gate, unless the two would touch each other again further along.
                if k not in run and ends[j] & ends[k] and not any((corners[i] & corners[k]) - (ends[i] & ends[k]) for i in run):
                    run.append(k)
        near = {of[k] for k in of if any(corners[j] & corners[k] for j in run)}
        pick = next((c for c in range(len(COLOURS)) if c not in near and list(of.values()).count(c) <= len(of) // len(COLOURS)), None)
        pick = next(c for c in range(len(COLOURS)) if c not in near) if pick is None else pick
        of.update({j: pick for j in run})
    return of


def rounded(path, r=0.42):
    """A path with its corners cut round."""
    p = [np.array(c, float) for c in path]
    out = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        u, v = b - a, c - b
        if abs(u[0] * v[1] - u[1] * v[0]) < 1e-9:
            out.append(b)
            continue
        for t in np.linspace(0, 1, 9):
            out.append((1 - t) ** 2 * (b - u * r) + 2 * t * (1 - t) * b + t**2 * (b + v * r))
    return out + [p[-1]]


def draw(source, out, centre=None):
    data = json.load(open(source))
    here = next(s for s in data['stations'] if s['name'].endswith('Central')) if centre is None else centre
    hubs = [s for s in data['stations'] if s['name'].endswith('Central')]
    middle = np.mean([s['at'] for s in hubs], axis=0)
    here = min(hubs, key=lambda s: np.hypot(*(np.array(s['at']) - middle)))
    x0, y0 = np.array(here['at']) - (WIDE / 2, HIGH / 2)
    px = lambda p: ((p[0] - x0) * K, HEAD + (p[1] - y0) * K)
    im = Image.new('RGB', (WIDE * K, HEAD + HIGH * K + 30), PAPER)
    d = ImageDraw.Draw(im)
    of = coloured(data['lines'])
    for i, line in enumerate(data['lines']):
        q = [px(p) for p in rounded(line['path'])]
        d.line(q, fill=PAPER, width=26, joint='curve')
    for i, line in enumerate(data['lines']):
        q = [px(p) for p in rounded(line['path'])]
        d.line(q, fill=COLOURS[of[i]], width=17, joint='curve')
    small, bold = ImageFont.truetype(FONT % 'SemiBold', 21), ImageFont.truetype(FONT % 'Bold', 30)
    taken = []
    for s in sorted(data['stations'], key=lambda s: -s['lines']):
        x, y = px(s['at'])
        r = 14 if s['lines'] > 1 else 10
        d.ellipse([x - r, y - r, x + r, y + r], fill='white', outline=INK, width=5 if s['lines'] > 1 else 4)
        if s is here:
            d.ellipse([x - 26, y - 26, x + 26, y + 26], outline=COLOURS[0], width=7)
        font = bold if s is here else small
        w, h = d.textbbox((0, 0), s['name'], font=font)[2:]
        for dx, dy in ((20, -h - 8), (20, 8), (-w - 20, -h - 8), (-w - 20, 8)):
            b = (x + dx, y + dy, x + dx + w, y + dy + h)
            if not any(b[0] < t[2] and t[0] < b[2] and b[1] < t[3] and t[1] < b[3] for t in taken):
                break
        taken.append(b)
        d.text(b[:2], s['name'], font=font, fill=INK, stroke_width=4, stroke_fill=PAPER)
    d.rectangle([0, 0, im.width, HEAD - 20], fill=(24, 52, 38))
    d.text((40, (HEAD - 20) / 2), here['name'], font=ImageFont.truetype(FONT % 'Bold', 76), fill=PAPER, anchor='lm')
    d.text((im.width - 40, (HEAD - 20) / 2), 'you are in the ring', font=ImageFont.truetype(FONT % 'Medium', 38), fill=PAPER, anchor='rm')
    im.save(out)
    return here['name']


if __name__ == '__main__':
    print(draw(*sys.argv[1:3]))
