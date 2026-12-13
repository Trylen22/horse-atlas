"""Rebuild with uv run --with numpy --with embreex tools/bake.py."""
import numpy as np
from glb import load

# Cosine-weighted visibility within 12 cm. Keep vertex order for GLTFLoader.
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh

parts = list(load("skeleton-bones"))
scene = EmbreeScene()
for _, p, f, n in parts:
    TriangleMesh(scene, p.copy(), f.astype("i"))
P, N = [np.concatenate([m[i] for m in parts]) for i in (1, 3)]
origin = P + N * 0.0006
rng = np.random.default_rng(57)


def unit(a):
    return a / np.linalg.norm(a, axis=1, keepdims=True)


ao = np.zeros(len(P))
for _ in range(192):
    direction = unit(N + unit(rng.normal(size=N.shape))).astype("f")
    hit = scene.run(origin, direction, query="DISTANCE")
    ao += np.maximum(0, 1 - hit / 0.12)
np.rint(255 * ao / 192).astype("B").tofile("assets/occlusion.bin")
