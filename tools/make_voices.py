#!/usr/bin/env python3
"""Spoken lines (ElevenLabs text-to-speech) -> assets/sound/<who>/<id>.mp3.

    ELEVEN_KEY_FILE=~/.config/hunt/elevenlabs_sfx_key.txt python3 tools/make_voices.py [--force] [who] [id ...]

gus: "Bob - Southern American", read flat and dry; ids match LINES in gus.js.
pip: "Callum - Husky Trickster", loose and delighted; ids match LINES in pip.js. Keep the text identical.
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
  "Oh, hey. Sit down. Or stand. You're a horse. We're always standing. That's the first thing nobody tells you.",
  "About six years ago I ate something in the meadow, and I have been extremely available ever since.",
  "The lights over the ridge aren't planes. They come down on Tuesdays and ask me about hooves. They don't have any. It's a sore subject.",
  "They told me the universe is a horse, dreaming it's a universe. I said, which horse? And they got really quiet.",
  "Did you know we can't throw up? Think about that. Everything you've ever eaten is still part of the plan.",
  "Have you ever really looked at a carrot? It's pointing at the center of the earth. It knows something.",
  "Gus thinks I work for the government. I do. I'm the government of this tower.",
  "Ego death is easy when you sleep standing up. You're halfway out the door all the time.",
  "My third eye is just my regular two eyes. Prey animal. They're on the sides. It's a whole thing.",
  "Juniper says I'm a lot. I'm the correct amount of horse for this many dimensions.",
  "The mushrooms by the falls aren't for you. They're not even for me. They're for the mushrooms.",
  "Here's the secret. Nothing is real. Also, get your teeth floated once a year.",
  "Okay. I have to go be a tower now. If anyone asks, you saw a very tall dog.",
]
VOICES = {'gus': ('KdlWohOPG3FU2KOnGrdV', GUS, {'stability': .62, 'similarity_boost': .8, 'style': .12}),
          'pip': ('N2lVS1w4EtoT3dr4eOWO', {**{f'line{i}': t for i, t in enumerate(PIP)},
                  'again': "You came back. Of course you did. Time is a circle. Mostly it's a paddock."},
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
