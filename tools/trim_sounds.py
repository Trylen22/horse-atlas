#!/usr/bin/env python3
"""Turn the raw takes in assets/sound/raw/ into the files the page loads (assets/sound/*.mp3).

One-shots: leading silence removed, cut after the sound dies away, short fade out, peak at -3 dB.
Loops (amb_*, wind): left whole and levelled; the page crossfades them at run time, so no seam is baked in.
Prints the level envelope of each one-shot so a take with several hits (or none) can be spotted without listening.
"""
import subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent / "assets/sound"
LOOPS = {"amb_day", "amb_night", "wind", "music"}
RATE = 44100

def pcm(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()

def write(x, path):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                    "-codec:a", "libmp3lame", "-q:a", "4", str(path)], input=x.astype(np.float32).tobytes(), check=True)

# Real recordings in assets/sound/src/ replace a generated take of the same name.
takes = {f.stem: f for f in (ROOT / "raw").glob("*.mp3")}
takes.update({f.stem: f for f in (ROOT / "src").glob("*.ogg")})
for name, src in sorted(takes.items()):
    x = pcm(src)
    if name in LOOPS:
        rms = np.sqrt(np.mean(x ** 2))
        x *= 0.07 / max(rms, 1e-6)                      # about -23 dBFS RMS
        x = np.clip(x, -0.98, 0.98)
        write(x, ROOT / f"{name}.mp3")
        print(f"{name:10s} loop  {len(x)/RATE:5.2f}s  rms {20*np.log10(rms):6.1f} dB")
        continue
    win = int(RATE * 0.01)
    env = np.sqrt(np.convolve(x ** 2, np.ones(win) / win, "same"))
    peak = env.max()
    loud = np.where(env > peak * 0.06)[0]
    start = max(0, loud[0] - int(RATE * 0.005))
    end = min(len(x), loud[-1] + int(RATE * 0.08))
    y = x[start:end].copy()
    fade = min(len(y), int(RATE * 0.06))
    y[-fade:] *= np.linspace(1, 0, fade)
    y *= 0.7 / max(np.abs(y).max(), 1e-6)
    write(y, ROOT / f"{name}.mp3")
    # distinct hits: envelope peaks at least 90 ms apart and over 35% of the loudest
    e = env[start:end]; hits = []; gap = int(RATE * 0.09)
    for i in np.argsort(e)[::-1]:
        if e[i] < peak * 0.35: break
        if all(abs(i - h) > gap for h in hits): hits.append(i)
    print(f"{name:10s} shot  {len(y)/RATE:5.2f}s  hits at {sorted(round(h/RATE,2) for h in hits)}")
