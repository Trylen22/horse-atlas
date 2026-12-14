"""Bake CMU mocap (BVH) into limb directions per frame for Gus (gus.js). Rest-pose independent: the page aims
each farmer bone along the recorded direction of the matching CMU bone, so the two skeletons' rest poses and
bone rolls never have to agree.

    python3 tools/mocap/bake.py   ->  site-bigworld/assets/gus-moves.json

Source: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), BVH conversion by Bruce Hahne (cgspeed);
137_29 "Normal Walk", 137_28 "Normal Wait" (the "Old Man" takes are theatrical: knees bent, torso folded). The database is free for any use.
"""
import json, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
import bvh

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'src-cmu-mocap'
# farmer bone: (CMU from, CMU to)
MAP = {
  'spine_01.x': ('Hips', 'Spine'), 'spine_02.x': ('Spine', 'Neck1'), 'neck.x': ('Neck1', 'Head'), 'head.x': ('Head', 'HeadEnd'),
  **{f'{f}.{s}': (f'{S}{a}', f'{S}{b}') for s, S in (('l', 'Left'), ('r', 'Right')) for f, a, b in (
    ('thigh_stretch', 'UpLeg', 'Leg'), ('leg_stretch', 'Leg', 'Foot'), ('foot', 'Foot', 'ToeBase'),
    ('shoulder', 'Shoulder', 'Arm'), ('arm_stretch', 'Arm', 'ForeArm'), ('forearm_stretch', 'ForeArm', 'Hand'), ('hand', 'Hand', 'HandIndex1'))},
}

def frame(P, R):
    head = P['Head'] + R['Head'].apply(np.array([0, 1.0, 0]))  # a point above the head along its axis
    P = dict(P); P['HeadEnd'] = head
    return P

def heading(P, a, b):
    d = P['Hips'][b] - P['Hips'][a]
    return np.arctan2(d[0], d[2]), np.linalg.norm(d[[0, 2]])

def clip(name, a, b, travel=False, fps=30):
    J, D, dt = bvh.load(SRC / f'{name}.bvh'); P, R = bvh.fk(J, D); P = frame(P, R)
    if travel: yaw, dist = heading(P, a, b)
    else:
        l = P['LeftUpLeg'][a:b].mean(0) - P['RightUpLeg'][a:b].mean(0)   # face along the pelvis normal
        f = np.cross(l, [0, 1, 0]); yaw = np.arctan2(f[0], f[2]); dist = 0
    c, s = np.cos(-yaw), np.sin(-yaw)
    rot = lambda v: np.stack([c * v[..., 0] + s * v[..., 2], v[..., 1], -s * v[..., 0] + c * v[..., 2]], -1)
    leg = np.median(np.linalg.norm(P['LeftUpLeg'] - P['LeftLeg'], axis=1) + np.linalg.norm(P['LeftLeg'] - P['LeftFoot'], axis=1))
    stand = np.median(P['Hips'][:, 1] - np.minimum(P['LeftFoot'][:, 1], P['RightFoot'][:, 1]))
    step = max(1, round(1 / (fps * dt)))
    frames = []
    for i in range(a, b, step):
        dirs = {}
        rf = rot
        if not travel:
            # Standing takes: the actor drifts round in place. Cancel each frame's own pelvis heading so the
            # page's yaw alone decides where Gus faces; posture relative to the pelvis is kept.
            l = P['LeftUpLeg'][i] - P['RightUpLeg'][i]; f = np.cross(l, [0, 1, 0]); y = np.arctan2(f[0], f[2])
            ci, si = np.cos(-y), np.sin(-y)
            rf = lambda v, ci=ci, si=si: np.stack([ci * v[..., 0] + si * v[..., 2], v[..., 1], -si * v[..., 0] + ci * v[..., 2]], -1)
        for k, (u, v) in MAP.items():
            d = rf(P[v][i] - P[u][i]); dirs[k] = [round(x, 4) for x in d / np.linalg.norm(d)]
        lat = rf(P['LeftUpLeg'][i] - P['RightUpLeg'][i]); lat /= np.linalg.norm(lat)
        floor = min(P['LeftToeBase'][i][1], P['RightToeBase'][i][1], P['LeftFoot'][i][1], P['RightFoot'][i][1])
        frames.append({'d': dirs, 'lat': [round(x, 4) for x in lat], 'hip': round(float((P['Hips'][i][1] - floor) / leg), 4)})
    # Rest pose (all rotations zero), turned to face +z the same way, so the page can retarget the change
    # from rest rather than raw directions (the two skeletons' rests differ, the spine most of all).
    rp = {}
    for j in J: rp[j.name] = j.offset.copy() if j.parent is None else rp[j.parent.name] + j.offset
    rp['HeadEnd'] = rp['Head'] + np.array([0, 1.0, 0])
    l = rp['LeftUpLeg'] - rp['RightUpLeg']; f = np.cross(l, [0, 1, 0]); ry = np.arctan2(f[0], f[2])
    c2, s2 = np.cos(-ry), np.sin(-ry)
    rrot = lambda v: np.array([c2 * v[0] + s2 * v[2], v[1], -s2 * v[0] + c2 * v[2]])
    rest = {k: [round(x, 4) for x in rrot(rp[v] - rp[u]) / np.linalg.norm(rp[v] - rp[u])] for k, (u, v) in MAP.items()}
    out = {'fps': 1 / (dt * step), 'frames': frames, 'rest': rest, 'stand': round(float(stand / leg), 4)}
    if travel: out['stride'] = round(float(dist / leg), 4)   # distance per loop, in leg lengths
    return out

def cycle(name, lo, hi):
    """One gait cycle between two left-toe lowest points, the pair whose poses match best."""
    J, D, dt = bvh.load(SRC / f'{name}.bvh'); P, _ = bvh.fk(J, D)
    y = P['LeftToeBase'][:, 1]
    mins = [i for i in range(lo + 5, hi - 5) if y[i] == y[i - 5:i + 6].min()]
    best = None
    for a, b in zip(mins, mins[1:]):
        if not 60 < b - a < 260: continue
        err = sum(np.linalg.norm((P[j][a] - P['Hips'][a]) - (P[j][b] - P['Hips'][b])) for j in ('LeftFoot', 'RightFoot', 'LeftHand', 'RightHand'))
        if best is None or err < best[0]: best = (err, a, b)
    return best[1], best[2]

a, b = cycle('137_29', 220, 820)
moves = {'walk': clip('137_29', a, b, travel=True), 'idle': clip('137_28', 1200, 2400)}
print('walk cycle', a, b, len(moves['walk']['frames']), 'frames, stride', moves['walk']['stride'], 'legs')
out = ROOT / 'site-bigworld/assets/gus-moves.json'
out.write_text(json.dumps(moves, separators=(',', ':')))
print(out, out.stat().st_size, 'bytes')
