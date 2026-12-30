"""serve.py PLAN: serves the builds of /cube a browser on this machine is to time.

Each build has a port of its own, since an export's addresses start at the
root. Prints what it measured as it goes, one line of JSON at a time, and ends
when every page has been, or at the plan's deadline.
"""

import base64
import json
import mimetypes
import pathlib
import statistics
import struct
import sys
import threading
import time
import zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

HERE = pathlib.Path(__file__).resolve().parent
PLAN = json.loads(pathlib.Path(sys.argv[1]).read_text())
BUILDS = PLAN["builds"]
FIRST_PORT = 9720
STARTED = time.monotonic()

# Every build once a round, each round starting from another, so that a card
# that warms up or slows down weighs on all of them alike.
VISITS = [
    (round_, (round_ + at) % len(BUILDS))
    for round_ in range(PLAN["rounds"])
    for at in range(len(BUILDS))
]
over = threading.Event()
lock = threading.Lock()
visit = 0
times: dict = {}
pictures: dict = {}
missing: set = set()


def say(**what) -> None:
    with lock:
        print(json.dumps({"at": round(time.monotonic() - STARTED), **what}), flush=True)


def address(index: int) -> str:
    return f"http://localhost:{FIRST_PORT + VISITS[index][1]}/cube?play&visit={index}"


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def answer(self, body: bytes, kind: str = "text/plain", status: int = 200) -> None:
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    @property
    def build(self) -> int:
        return self.server.server_port - FIRST_PORT

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        root = HERE / "sites" / BUILDS[self.build]
        if path == "/cube":
            round_ = VISITS[visit][0]
            plan = {**PLAN, "pictures": round_ < PLAN["pictured"]}
            opening = f"<script>globalThis.__plan = {json.dumps(plan)};\n{(HERE / 'page.js').read_text()}</script>"
            page = (root / "cube.html").read_text().replace("<head>", "<head>" + opening, 1)
            self.answer(page.encode(), "text/html; charset=utf-8")
            return
        file = (root / path.lstrip("/")).resolve()
        if root.resolve() in file.parents and file.is_file():
            self.answer(file.read_bytes(), mimetypes.guess_type(file.name)[0] or "application/octet-stream")
        else:
            missing.add(path)
            self.answer(b"", status=404)

    def do_POST(self) -> None:
        global visit
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        at = urlparse(self.path)
        if at.path == "/told":
            told = json.loads(body)
            scene = told.pop("scene", None)
            if scene:
                times.setdefault((told["pose"], self.build), []).append((scene, told["frame"]))
                told["ms"] = round(statistics.median(scene), 3)
                told["tenth"] = round(scene[len(scene) // 10], 3)
                told["frames"] = len(scene)
                told["frame"] = round(told["frame"], 2)
            say(build=BUILDS[self.build], round=VISITS[visit][0], **told)
            self.answer(b"")
        elif at.path == "/shot":
            asked = {key: value[0] for key, value in parse_qs(at.query).items()}
            keep(int(asked["pose"]), self.build, asked, body)
            self.answer(b"")
        elif at.path == "/next":
            visit += 1
            if visit < len(VISITS):
                self.answer(address(visit).encode())
            else:
                visit -= 1
                self.answer(b"")
                over.set()


def difference(other: bytes, packed: bytes) -> object:
    """How many of a picture's bytes differ, by how much at most, or 0."""
    if other == packed:
        return 0
    if len(other) != len(packed):
        return "another size"
    off = [abs(a - b) for a, b in zip(other, packed) if a != b]
    return {"bytes": len(off), "of": len(packed), "over 2": sum(by > 2 for by in off), "most": max(off)}


def keep(pose: int, build: int, asked: dict, body: bytes) -> None:
    """Holds a frame's picture, and says how it differs from the build before it."""
    width, height, row = (int(asked[key]) for key in ("width", "height", "row"))
    packed = b"".join(body[y * row : y * row + width * 4] for y in range(height))
    bright = sum(packed[1::4 * 97]) / max(1, len(packed[1::4 * 97]))
    own = pictures.get((pose, build))
    pictures[pose, build] = (width, height, asked["format"], packed)
    told = {"picture": BUILDS[build], "pose": pose, "green": round(bright, 1)}
    if (pose, build - 1) in pictures and BUILDS[build] == "draft":
        told["from main"] = difference(pictures[pose, build - 1][3], packed)
    if own:
        told["from its last"] = difference(own[3], packed)
    say(**told)
    if PLAN.get("keep"):
        pathlib.Path(f"{BUILDS[build]}-{pose}-{VISITS[visit][0]}.png").write_bytes(base64.b64decode(small(pictures[pose, build], 1)))


def small(picture: tuple, by: int) -> str:
    """A picture at a `by`th of its size, as a PNG in base64."""
    width, height, format_, packed = picture
    order = (2, 1, 0) if format_.startswith("bgra") else (0, 1, 2)
    rows = []
    for y in range(0, height - by + 1, by):
        line = packed[y * width * 4 : (y + 1) * width * 4]
        thin = bytearray()
        for x in range(0, width - by + 1, by):
            thin += bytes(line[x * 4 + c] for c in order)
        rows.append(b"\0" + bytes(thin))

    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    header = struct.pack(">IIBBBBB", width // by, height // by, 8, 2, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(b"".join(rows), 9)) + chunk(b"IEND", b"")
    return base64.b64encode(png).decode()


servers = [ThreadingHTTPServer(("127.0.0.1", FIRST_PORT + at), Handler) for at in range(len(BUILDS))]
for server in servers:
    threading.Thread(target=server.serve_forever, daemon=True).start()
pathlib.Path(sys.argv[2]).write_text(address(0))
finished = over.wait(PLAN["deadlineSeconds"])
say(missing=sorted(missing))
say(finished=finished, seconds=round(time.monotonic() - STARTED))

for pose, where in enumerate(PLAN["poses"]):
    row = {}
    for build, name in enumerate(BUILDS):
        rounds = times.get((pose, build), [])
        if rounds:
            medians = [statistics.median(scene) for scene, _ in rounds]
            row[name] = {
                "ms": round(statistics.median(medians), 3),
                "rounds": [round(value, 3) for value in medians],
                "frame": round(statistics.median(frame for _, frame in rounds), 2),
            }
    say(summary=pose, floor=where["n"], yaw=where["yaw"], **row)
for pose in PLAN["show"]:
    if (pose, len(BUILDS) - 1) in pictures:
        png = small(pictures[pose, len(BUILDS) - 1], PLAN["shrink"])
        for at in range(0, len(png), 8000):
            say(png=png[at : at + 8000], pose=pose)
