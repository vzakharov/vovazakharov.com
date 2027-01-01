"""A surveyor's plan of a piece of the window, for finding where to stand: plan.py <out> <west> <south> <east> <north>.

Metres, as in place.py. Rooms still of the maze are white, pockets orange, the tracks' rooms grey.
"""
import sys

from PIL import Image, ImageDraw

import place

out, west, south, east, north = sys.argv[1], *map(float, sys.argv[2:6])
K = min(1500 / (east - west), 1500 / (north - south))
at = lambda p: ((p[0] - west) * K, (north - p[1]) * K)
im = Image.new('RGB', (int((east - west) * K), int((north - south) * K)), 'white')
d = ImageDraw.Draw(im)
middle = ((west + east) / 2, (south + north) / 2)
rooms = place.within(middle, max(east - west, north - south) / 2)
for x, y in rooms:
    a, b, c, e = place.room(x, y).bounds
    fill = (205, 205, 205) if place.TAKEN[y, x] else (255, 214, 150) if place.LOST[y, x] else 'white'
    d.rectangle([*at((a, e)), *at((c, b))], fill=fill)
for kind, colour in (('maze', (140, 150, 160)), ('bound', (20, 20, 20))):
    for shape, foot, _ in place.walls(rooms)[kind]:
        if foot == 0:
            a, b, c, e = shape.bounds
            d.rectangle([*at((a, e)), *at((c, b))], fill=colour)
for q, colour in zip(place.TRACKS, ((0, 114, 188), (214, 39, 40), (0, 148, 84))):
    for off in (-place.EDGE, 0, place.EDGE):
        d.line([at(p) for p in place.beside(q, off)], fill=colour, width=4 if off else 2)
    for p in q[::4]:
        d.ellipse([at(p)[0] - 4, at(p)[1] - 4, at(p)[0] + 4, at(p)[1] + 4], fill=colour)
for hall, _ in place.STATIONS:
    d.line([at(p) for p in hall], fill=(180, 120, 0), width=6)
for n in range(int(west) // 10 * 10 + 10, int(east), 10):
    d.line([at((n, south)), at((n, north))], fill=(225, 190, 235) if n % 50 else (190, 90, 210))
    d.text((at((n, north))[0] + 3, 2), str(n), fill=(140, 0, 160))
for n in range(int(south) // 10 * 10 + 10, int(north), 10):
    d.line([at((west, n)), at((east, n))], fill=(225, 190, 235) if n % 50 else (190, 90, 210))
    d.text((2, at((west, n))[1] + 2), str(n), fill=(140, 0, 160))
im.save(out)
