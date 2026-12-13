import json, numpy as np, struct


def load(name):
    d = open("assets/" + name + ".glb", "rb").read()
    n = struct.unpack_from("<I", d, 12)[0]
    j = json.loads(d[20 : 20 + n])

    def read(i):
        a = j["accessors"][i]
        v = j["bufferViews"][a["bufferView"]]
        return np.frombuffer(
            d,
            {5126: "f", 5125: "I", 5123: "H"}[a["componentType"]],
            offset=28 + n + v.get("byteOffset", 0) + a.get("byteOffset", 0),
            count=a["count"] * {"SCALAR": 1, "VEC3": 3}[a["type"]],
        ).reshape(-1, 3)

    for node in j["nodes"]:
        if "mesh" in node:
            p = j["meshes"][node["mesh"]]["primitives"][0]
            yield (
                node["name"],
                read(p["attributes"]["POSITION"]),
                read(p["indices"]),
                read(p["attributes"]["NORMAL"]),
            )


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
