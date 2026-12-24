#!/usr/bin/env python3
"""Pack the animal viewer into one HTML file that opens by itself, with no server and no network.

    python3 tools/cow/page.py out.html cow|sheep,goat|... [three folder]

The three folder holds build/three.module.js and examples/jsm/... of three 0.170; without it they are fetched from jsdelivr.
"""
import base64, re, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CDN = "https://cdn.jsdelivr.net/npm/three@0.170.0/"
out, who, three = Path(sys.argv[1]), sys.argv[2].split(","), Path(sys.argv[3]) if len(sys.argv) > 3 else None
KINDS = {"cow": ("Cow", "cow.bin", "moo_*.mp3"), "sheep": ("Sheep", "ewe.bin", "baa_*.mp3"), "goat": ("Goat", "goat.bin", "goat_*.mp3")}

def lib(path):
    if three: return (three / path).read_text()
    with urllib.request.urlopen(CDN + path, timeout=120) as r: return r.read().decode()

data = lambda raw, kind: f"data:{kind};base64," + base64.b64encode(raw if isinstance(raw, bytes) else raw.encode()).decode()
own = lambda name: re.sub(r"from\s*'\./([\w-]+)\.js'", r"from '\1'", (ROOT / name).read_text())
modules = {
    "three": lib("build/three.module.js"),
    "three/addons/controls/OrbitControls.js": lib("examples/jsm/controls/OrbitControls.js"),
    "three/addons/objects/Sky.js": lib("examples/jsm/objects/Sky.js"),
    **{n: own(n + ".js") for n in ("thin", "steady", "beast", "cow-rig", "cow", "small-rig", "ewe", "nanny")},
    "valley": "export const ground=()=>0;",                              # a level field
}
page = (ROOT / "tools/cow/cow.html").read_text()
imports = ",\n".join(f'"{k}":"{data(v, "text/javascript")}"' for k, v in modules.items())
page, n = re.subn(r'<script type="importmap">.*?</script>', lambda _: '<script type="importmap">{"imports":{' + imports + "}}</script>", page, flags=re.S)
assert n == 1
def files(k):
    _, body, voice = KINDS[k]
    sounds = ",".join(f'"{data(p.read_bytes(), "audio/mpeg")}"' for p in sorted((ROOT / "assets/sound").glob(voice)))
    return f'{k}:{{bin:"{data((ROOT / "assets" / body).read_bytes(), "application/octet-stream")}",voice:[{sounds}]}}'
pack = "<script>window.FARM_DATA={" + ",".join(map(files, who)) + "};</script>\n"
page = page.replace("<title>Farm animals</title>", f"<title>{' and '.join(KINDS[k][0] for k in who)}</title>")
page = page.replace('<script type="module">', pack + '<script type="module">', 1)
assert "http" not in re.sub(r"data:[^\"]+", "", page).replace("http://www.w3.org", ""), "still reaches for the network"
out.write_text(page); print(out, f"{out.stat().st_size / 1e6:.1f} MB")
