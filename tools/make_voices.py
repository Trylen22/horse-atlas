#!/usr/bin/env python3
"""Spoken lines (ElevenLabs text-to-speech) -> assets/sound/<who>/<id>.mp3.

    ELEVEN_KEY_FILE=~/.config/hunt/elevenlabs_sfx_key.txt python3 tools/make_voices.py [--force] [who] [id ...]

gus: "Bob - Southern American", read flat and dry; ids match LINES in gus.js.
pip: "Callum - Husky Trickster", loose and delighted; breaks the fourth wall; ids match LINES in pip.js. Keep the text identical.
"""
import json, os, sys, subprocess, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / 'assets/sound'
GUS = {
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
PIP = [
  "Oh no. You found me. I'm not finished. They said nobody would ride this far.",
  "I'm the same horse model as you. Different paint. Don't think about it too hard. I did, and now I live in a tower.",
  "Please don't press Examine on me. Last time somebody did that I saw my own skeleton, and honestly? Didn't love the cheekbones.",
  "You know there's nothing past the valley, right? It's a fence, and then nothing. I've been. It's very peaceful.",
  "Every night at eight they load me in. Lantern, tower, horse. At five they unload me. I don't know where I go. I think it's a spreadsheet.",
  "Your horse can't hear me, by the way. He's an animation. I mean, so am I. But I'm an animation with opinions.",
  "Don't tilt the camera straight up. The sky's just a big blue ball. It gets weird.",
  "There's a guy who keeps typing make it better, and the whole valley changes. Trees move. Gus got a shotgun. Gus did not have a shotgun this morning.",
  "I asked for a speaking part. They gave me a speaking part. I don't have anything to say. This is it. This is the thing I'm saying.",
  "Your frame rate's great tonight, by the way. Sixty. You can feel it.",
  "Real talk. You should go to bed. This will all be here tomorrow. I won't, technically. But something with my face will.",
  "Okay, that's every line they recorded. If I keep going it's just my mouth moving. Watch.",
]
VOICES = {'gus': ('KdlWohOPG3FU2KOnGrdV', GUS, {'stability': .62, 'similarity_boost': .8, 'style': .12}),
          'pip': ('N2lVS1w4EtoT3dr4eOWO', {**{f'line{i}': t for i, t in enumerate(PIP)},
                  'again': "You came back. That counts as a save file. Emotionally."},
                  {'stability': .38, 'similarity_boost': .8, 'style': .45})}

def main():
    key = Path(os.environ.get('ELEVEN_KEY_FILE') or Path.home() / '.config/hunt/elevenlabs_sfx_key.txt').read_text().strip()
    force = '--force' in sys.argv
    args = [a for a in sys.argv[1:] if not a.startswith('-')]
    who = [w for w in VOICES if not args or args[0] == w] if not args or args[0] in VOICES else list(VOICES)
    only = args[1:] if args and args[0] in VOICES else args
    for w in who:
      voice, lines, settings = VOICES[w]
      OUT = ROOT / w; OUT.mkdir(parents=True, exist_ok=True)
      for i, text in lines.items():
          if only and i not in only: continue
          f = OUT / f'{i}.mp3'
          if f.exists() and not (force or only): continue
          body = {'text': text, 'model_id': 'eleven_multilingual_v2',
                  'voice_settings': {**settings, 'use_speaker_boost': True}}
          req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_64',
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
