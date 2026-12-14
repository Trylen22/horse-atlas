#!/usr/bin/env python3
"""Gus Varga's spoken lines (ElevenLabs text-to-speech) -> assets/sound/gus/<id>.mp3.

    ELEVEN_KEY_FILE=~/.config/hunt/elevenlabs_sfx_key.txt python3 tools/make_gus_voice.py [--force] [id ...]

Voice: "Bob - Southern American", read flat and dry. The ids match LINES in gus.js; keep the text identical.
"""
import json, os, sys, subprocess, urllib.request
from pathlib import Path

VOICE = 'KdlWohOPG3FU2KOnGrdV'
OUT = Path(__file__).resolve().parent.parent / 'assets/sound/gus'
LINES = {
  'first0': "That's a mill. Not a petting zoo.",
  'crash0': "That fence was straight this morning.",
  'crash1': "You hit my building.",
  'crash2': "Every single time.",
  'loiter0': "I can see you.",
  'loiter1': "You again.",
  'loiter2': "Can I help you. That's not a question.",
  'night0': "It's the middle of the night.",
  'warn0': "This is the warning one.",
  'salt0': "This one isn't.",
  'afterWarn0': "Next one's rock salt.",
  'afterSalt0': "Rock salt. He'll live.",
  'gone0': "Yeah. Keep going.",
  'leave0': "Tell Walt he still owes me.",
  'leave1': "And stay off my bridge.",
}

def main():
    key = Path(os.environ.get('ELEVEN_KEY_FILE') or Path.home() / '.config/hunt/elevenlabs_sfx_key.txt').read_text().strip()
    force = '--force' in sys.argv
    only = [a for a in sys.argv[1:] if not a.startswith('-')]
    OUT.mkdir(parents=True, exist_ok=True)
    for i, text in LINES.items():
        if only and i not in only: continue
        f = OUT / f'{i}.mp3'
        if f.exists() and not (force or only): continue
        body = {'text': text, 'model_id': 'eleven_multilingual_v2',
                'voice_settings': {'stability': .62, 'similarity_boost': .8, 'style': .12, 'use_speaker_boost': True}}
        req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_64',
            data=json.dumps(body).encode(), headers={'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
        raw = urllib.request.urlopen(req, timeout=120).read()
        tmp = f.with_suffix('.raw.mp3'); tmp.write_bytes(raw)
        # Trim the lead-in, level it, mono 64 kbps.
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-ac', '1', '-af',
            'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-2', '-codec:a', 'libmp3lame', '-b:a', '64k', str(f)], check=True)
        tmp.unlink()
        print('wrote', f.name, f.stat().st_size)

if __name__ == '__main__':
    main()
