"""Rebuild with python3 tools/jaw.py (NumPy and SciPy)."""

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from glb import load

_, p, f, _ = next(load("skull-photo"))
# Lateral occlusal line in scan mm, from behind the jaw to the incisors.
line = np.array(
    [
        [-310, -20],
        [-246, 30],
        [-192, 66],
        [-174, 96],
        [-120, 78],
        [-98, 8],
        [-64, -32],
        [-15, -72],
        [72, -96],
        [155, -110],
        [233, -124],
        [267, -156],
        [310, -166],
    ]
)
x, y, z = p[f].mean(1).T * 1000
jaw = y < np.interp(x, *line.T)
# Weld the UV seams for connectivity only. Return detached chips to the
# adjoining surface without changing any vertex, normal or texture coordinate.
points, lookup = np.unique(p, axis=0, return_inverse=True)
tri = lookup.ravel()[f]
for side in [False, True]:
    faces = tri[jaw == side]
    graph = coo_matrix(
        (np.ones(faces.size), (faces.ravel(), np.roll(faces, 1, 1).ravel())),
        shape=(len(points),) * 2,
    )
    _, labels = connected_components(graph, directed=False)
    ids = labels[faces[:, 0]]
    count = np.bincount(ids)
    # Process the jaw last so the scan's tiny disconnected speck stays
    # with the cranium, away from the isolated lower jaw.
    jaw[jaw == side] = (ids == count.argmax()) == side
np.packbits(jaw, bitorder="little").tofile("assets/jaw.bin")
