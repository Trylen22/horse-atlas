#!/usr/bin/env python3
"""Generate the game's sound effects with the ElevenLabs sound-generation API.

    python3 tools/make_sounds.py            # make what is missing
    python3 tools/make_sounds.py --force    # remake everything

Raw takes go to assets/sound/raw/ (git-ignored); tools/trim_sounds.sh turns them into the files the page loads.
The key is read from the file named in ELEVEN_KEY_FILE, else ~/.config/hunt/elevenlabs_api_key.txt (never printed).
That key cannot make sound effects; Gus's sounds were made with ELEVEN_KEY_FILE=~/.config/hunt/elevenlabs_sfx_key.txt. The prompts describe sounds only.
"""
import json, sys, urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets/sound/raw"
# The whinny is a real recording, not generated: assets/sound/src/whinny.ogg is "Wiehern.ogg" by Hü.,
# public domain, https://commons.wikimedia.org/wiki/File:Wiehern.ogg
SFX = {
    "amb_day":   ("open meadow ambience on a calm morning, a few songbirds, light breeze in tall grass, natural field recording, no music, no voices", 14.0),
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
    "shotgun":   ("one double-barrel shotgun blast outdoors in a wide river valley, sharp crack then a long rolling echo off the hills, nothing else", 3.0),
    "gunbreak":  ("an old double-barrel shotgun being broken open, two spent shells pulled out, two shells loaded, action snapped shut, close, dry", 2.4),
    "crack":     ("one sharp loud bone fracture snap, a thick bone breaking, dry crack with a short wet crunch, close, nothing else", 0.6),
    "thud_a":    ("a very heavy body slamming into hard ground, deep dull thud with a grunt of air knocked out, close, nothing else", 0.9),
    "thud_b":    ("a five hundred kilogram animal crashing down onto packed earth, one deep heavy impact thump with a little rattle, close", 0.9),
    "moo_a":     ("one dairy cow mooing once, a long low natural moo that rises a little and falls away, outdoors in a pasture, close, nothing else", 2.8),
    "moo_b":     ("one adult cow lowing once, short soft deep moo with a breathy end, outdoors, close, nothing else", 2.0),
    "moo_c":     ("one cow calling loudly once across a field, full open moo, natural field recording, nothing else", 3.0),
    "baa_a":     ("one adult ewe bleating once, a single throaty baaa with a natural wavering tremble, outdoors in a pasture, close, nothing else", 1.6),
    "baa_b":     ("one sheep giving one short low muffled bleat, calm, outdoors, close, nothing else", 1.2),
    "baa_c":     ("one sheep calling loudly once across a field, long wavering baaa, natural field recording, nothing else", 2.0),
    "goat_a":    ("one adult goat bleating once, a single nasal meh-eh-eh with a fast tremble, outdoors, close, nothing else", 1.4),
    "goat_b":    ("one grumpy old goat giving one short flat bleat, close, dry, nothing else", 1.0),
    "door":      ("an old heavy wooden mill door creaking open slowly on iron hinges, close, nothing else", 2.0),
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
