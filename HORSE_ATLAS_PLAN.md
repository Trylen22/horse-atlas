# Horse Atlas

Choose **Examine** or press **E**. Shift+E retains the horse’s right turn. The horse slows to a stand, the camera turns to his left side and a scan travels from nose to tail in 1.2 seconds. **Back to horse** or Escape reverses the scan and restores the previous camera. The horse stays standing. Space and **Skip transition** skip in either direction. Reduced motion uses a 150 ms crossfade and instant camera changes.

**Fit** or **F** keeps the current angle and frames the selection, or everything visible when nothing is selected. It uses the canvas area beside the catalog (above it on phones). Use **Show all** to clear a selection. Search the 177 pieces by name, abbreviation, region or Latin term. The separate **Skull detail** view uses the Edinburgh CT at 0.60 m display scale.

## Registration during the scan

The coordinate system is metres, +X cranial, +Y dorsal and −Z left. [registration.js](registration.js) maps landmarks from the SA Anatomy specimen to the procedural horse’s rest coordinates. Each mesh gets one transform. Every frame applies the live joint matrix relative to the horse’s group after subtracting the joint’s rest translation. A separate copy of the skin reads the same pose. The coat and bones share a clipping plane in horse coordinates. A narrow light band marks the plane and a translucent Fresnel shell remains behind it.

| Specimen | Procedural attachment |
| --- | --- |
| Skull, jaw and teeth | Head pivot at the poll |
| C1–C7 | Seven offsets along neck3, neck2 and neck1 |
| Thoracic and lumbar vertebrae | Chest, ribs, loin and hips, with each rib following its vertebra |
| Pelvis and sacrum | Hips, registered to the hip sockets and dock |
| Caudal vertebrae | Tail0 through tail2 along the dock |
| Scapula, humerus, radius–ulna | Scap, hum and rad on the corresponding side |
| Femur, patella and tibia | Fem and tib, with patella following the femur |
| Carpus and MC3, tarsus and MT3 | Can and hcan from wrist or hock to fetlock |
| P1, P2 and P3 | Pas or hpas for the proximal pair, hoof or hhoof for the distal phalanx |

Long bones rotate and scale along the line between joint landmarks, with separate width adjustments. The barrel, back and raised head differ in proportion between models. As the shell fades, the transforms ease back to identity so students see the original shapes and spacing. Registration is a visual approximation for the ordinary standing horse. Extreme poses and extended or two-headed variants are outside this fit.

## Bone surfaces

The photographed head uses matousekfoto’s textured scan. [specimen.js](specimen.js) anchors its condyles near the front of C1, fits the sagittal angle and scale to the upper central incisor and estimated orbit, and matches the transverse envelope of the original head. The scan is welded at the bite. [tools/jaw.py](tools/jaw.py) separates triangles along an approximate lateral bite line and checks connectivity across UV seams. The isolated pieces have open edges. Selecting a tooth restores the segmented SA head for dental study. The original teeth are hidden with the photograph.

The remaining bones retain the artist’s geometry. A seeded, triplanar material adds mineral mottling, pore normals, warmer recessed surfaces and roughness changes. Long-bone end and joint masks estimate surface type from position and normal. These are illustrative. [tools/bake.py](tools/bake.py) samples 192 cosine-weighted rays per vertex over 12 cm and stores one occlusion byte per vertex. Regenerate the two binary sidecars from site/ if GLB triangle or vertex ordering changes.

See **About this model** and the [segmentation report](docs/bones/REPORT.md) for attribution and anatomical limitations.

## GPU comparisons

| View | Before | After |
| --- | --- | --- |
| Skull | [Original](docs/atlas/before/skull.jpg) | [Photograph](docs/atlas/after/skull.jpg) and [mandible](docs/atlas/after/mandible.jpg) |
| Left femur | [Original](docs/atlas/before/femur.jpg) | [Dry bone](docs/atlas/after/femur.jpg) |
| Transition | [Fade](docs/atlas/before/transition.jpg) | [Mid-sweep](docs/atlas/after/transition.jpg) |
| Full study | [Original](docs/atlas/before/full.jpg) | [Current](docs/atlas/after/full.jpg) |

Run `python3 tests/atlas.py` against the existing server at http://127.0.0.1:8440/ for the Chrome GPU study and return flow.

## Next

1. Review the landmark fit and jaw separation with an anatomy instructor before extending registration to frozen strides.
2. Add missing anatomy, starting with splints, sesamoids and navicular bones. Review the thoracic count and fused elements.
3. Add muscle layers with attachments and independent visibility.
