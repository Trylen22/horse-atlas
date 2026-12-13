"""Read the packed triangle attributes in the two Horse Atlas GLBs."""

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
