#!/usr/bin/env python3
"""Generate the game's sound effects with the ElevenLabs sound-generation API.

    python3 tools/make_sounds.py            # make what is missing
    python3 tools/make_sounds.py --force    # remake everything

Raw takes go to assets/sound/raw/ (git-ignored); tools/trim_sounds.sh turns them into the files the page loads.
The key is read from the file named in ELEVEN_KEY_FILE, else ~/.config/hunt/elevenlabs_api_key.txt (never printed). The prompts describe sounds only.
"""
import json, sys, urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets/sound/raw"
# The whinny is a real recording, not generated: assets/sound/src/whinny.ogg is "Wiehern.ogg" by Hü.,
# public domain, https://commons.wikimedia.org/wiki/File:Wiehern.ogg
SFX = {
    "amb_day":   ("open meadow ambience on a calm morning, a few songbirds, light breeze in tall grass, natural field recording, no music, no voices", 14.0),
    "amb_night": ("quiet countryside night ambience, steady crickets, a few distant frogs, very light air, natural field recording, no music", 14.0),
    "wind":      ("steady smooth wind rushing past the ears while moving fast outdoors, constant, no gusts, no other sounds", 8.0),
    "nicker":    ("a soft low friendly horse nicker, close, nothing else", 1.6),
    "snort":     ("a horse snorting once, blowing air through its nostrils, close, nothing else", 1.2),
    "grunt":     ("a horse's short effort grunt and sharp exhale as it pushes off the ground, close", 0.8),
    "hoof_a":    ("one single heavy horse hoof thud on soft grass turf, one dull impact only, close, dry", 0.5),
    "hoof_b":    ("one single horse hoof step landing on damp grass and earth, one soft heavy thump only, close", 0.5),
    "hoof_c":    ("one single dull muffled thud of a bare hoof on soft grass, deep and low, no metal, no jingle, no tack, one impact only", 0.5),
    "land":      ("a heavy horse landing on grass after a jump, two quick deep thuds and a huff of breath", 1.2),
    "music":     ("very soft warm ambient music, slow gentle pad swells with a few sparse felt piano notes, peaceful open countryside mood, no drums, no vocals, quiet background score", 22.0),
    "owl":       ("a single distant owl hooting twice at night, natural, nothing else", 3.0),
}

def key() -> str:
    import os
    path = os.environ.get("ELEVEN_KEY_FILE") or str(Path.home() / ".config/hunt/elevenlabs_api_key.txt")
    raw = Path(path).read_text().strip()
    return raw.split("=", 1)[1].strip().strip('"') if "=" in raw else raw

def main() -> None:
    force = "--force" in sys.argv
    only = [a for a in sys.argv[1:] if not a.startswith("-")]
    OUT.mkdir(parents=True, exist_ok=True)
    k = key()
    for name, (prompt, secs) in SFX.items():
        if only and name not in only: continue
        f = OUT / f"{name}.mp3"
        if f.exists() and not (force or only):
            print("have", f.name); continue
        req = urllib.request.Request("https://api.elevenlabs.io/v1/sound-generation",
            data=json.dumps({"text": prompt, "duration_seconds": secs, "prompt_influence": 0.6}).encode(),
            headers={"xi-api-key": k, "Content-Type": "application/json", "Accept": "audio/mpeg"})
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                f.write_bytes(r.read())
            print("wrote", f.name, f.stat().st_size, "bytes")
        except urllib.error.HTTPError as e:
            print("FAILED", name, e.code, e.read()[:300].decode(errors="replace"))

if __name__ == "__main__":
    main()
