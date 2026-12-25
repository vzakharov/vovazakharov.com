"""Build the Horizons VST3 set. Default is native. Cross builds need ziglang 0.14.1."""

import os
import platform
import plistlib
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from catalog import NAMES as names
from sdk import include_directory

base = Path(__file__).resolve().parent
output = base.parent / "build"
arch = {"arm64": "aarch64", "amd64": "x86_64"}.get(platform.machine().lower(), platform.machine().lower())
native = arch + "-" + {"darwin": "macos", "win32": "windows-gnu"}.get(sys.platform, sys.platform)
target = sys.argv[1] if len(sys.argv) > 1 else native
cc = (
    [os.getenv("CC", "cc")]
    if target == native
    else [sys.executable, "-m", "ziglang", "cc", "-target", target]
)
mac = "macos" in target
win = "windows" in target


def build(index):
    name = names[index]
    dest = output / target / (name + ".vst3") / "Contents"
    binary = (
        dest
        / ("MacOS" if mac else "x86_64-win" if win else target)
        / (name + ("" if mac else ".vst3" if win else ".so"))
    )
    binary.parent.mkdir(parents=True, exist_ok=True)
    if mac:
        meta = {
            "CFBundleExecutable": name,
            "CFBundleName": name,
            "CFBundlePackageType": "BNDL",
            "CFBundleIdentifier": "music.horizons." + name.lower(),
            "CFBundleVersion": "1.1.0",
            "CFBundleShortVersionString": "1.1.0",
            "CFBundleInfoDictionaryVersion": "6.0",
        }
        (dest / "Info.plist").write_bytes(plistlib.dumps(meta))
    flags = [
        "-O3",
        "-std=c11",
        "-I",
        str(include),
        "-fvisibility=hidden",
        "-fPIC",
        "-dynamiclib" if mac else "-shared",
    ]
    if mac:
        flags.extend(["-g0", "-Wl,-install_name,@rpath/" + name])
    if mac and target != native:
        flags.append("-Wl,-S")
    if not mac:
        flags.append("-s")
    subprocess.run(
        cc
        + flags
        + [
            f"-DVOICE={index}",
            f'-DPLUGIN_NAME="{name}"',
            "Synth.c",
            "Plugin.c",
            "-lm",
            "-o",
            str(binary),
        ],
        cwd=base,
        check=True,
    )
    if mac and target == native:
        subprocess.run(["codesign", "--force", "--sign", "-", str(dest.parent)], check=True)
    print(name, flush=True)


if __name__ == "__main__":
    include = include_directory(output)
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(
            pool.map(
                build,
                [names.index(n) for n in sys.argv[2:]] if len(sys.argv) > 2 else range(len(names)),
            )
        )
