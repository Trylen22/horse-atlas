# Skeleton segmentation and head assets (2026-12-13)

Source: "Horse Skeleton" by SA Anatomy (Sketchfab, CC BY 4.0): one mesh, 42,577 verts / 69,582 tris, split into 177
connected islands (coincident verts merged at 1e-6 m), all named. Thoracic vertebrae identified by matching each rib head
to its vertebra. Build scripts: ../tools/ (build.py, ct2.py, sk.py, render.html, shoot.py; need trimesh + pymeshlab).

## Frame (assets/skeleton-bones.glb)
Meters, +Y up, ground (lowest hoof) at 0, +X cranial, +Z = horse right, -Z = horse left, z = 0 median plane.
Scale 1.17917 so withers (top of model T9) = 1.600 m. Height 1.81 m, nose-to-tail 2.86 m. 177 nodes named by bone id.
data/bones.json: metadata + one entry per bone; data/bones-islands.json: triangle runs per bone in the source gltf.

## Counts (model vs normal horse)
| Group | Model | Normal |
|---|---|---|
| Skull / mandible | 1 / 1 | |
| Incisors | 11 islands | 12 (upper I1 L+R merged) |
| Cheek teeth | 32 (8 per arcade) | 24 (to 28 with wolf teeth) |
| Canines, hyoid | 0, 0 | 0–4, present |
| Cervical | 7 | 7 |
| Thoracic | **17** | 18 |
| Rib pairs | **17** (8 sternal, 9 asternal) | 18 |
| Sternum, costal cartilages | 0 | present |
| Lumbar | 6 | 6 |
| Sacrum | 1 (fused) | 1 |
| Caudal | 15 | 15–21 |
| Thoracic limb / side | 13 | |
| Pelvic limb / side | 13 | |

## Discrepancies and simplifications
- 17 thoracic vertebrae and 17 rib pairs; numbered as modeled (medium confidence), not forced to 18.
- Withers summit at model T9; real horse about T4–T6 (artistic shaping).
- Cheek teeth 8 per arcade: low confidence, no PM/M or Triadan identity.
- Carpus: radial, intermediate, ulnar / C2, C3, C4; no accessory carpal (ulnar carpal may stand in); C2 has a small palmar artifact.
- Tarsus: talus, calcaneus high; central tarsal, T3, T4 medium; T1+2 not modeled.
- Not modeled: splint bones (MC2/4, MT2/4), proximal sesamoids, navicular, separate fibula, hyoid, sternum, costal cartilages.
- Fused: radius+ulna, skull, sacrum, each os coxae (ilium/ischium/pubis).

## Confidence
High: skull, mandible, C1–C7, L1–L6, sacrum, Cd1–15, long bones, scapula, os coxae, patella, talus, calcaneus, MC3, MT3, P1–P3.
Medium: T1–T17 and ribs, carpals, central tarsal, T3, T4, incisors. Low: cheek-tooth identity.

## Renders (docs/bones/)
left_lateral, right_lateral, cranial, dorsal_spine, head_lateral, head_ventral, distal_forelimb_lateral, carpus_dorsal,
carpus_lateral, carpus_palmar, hock_lateral, hock_dorsal, distal_hindlimb_lateral.

## Head assets (original folders untouched)
| File | Bytes | Triangles | Notes |
|---|---|---|---|
| skeleton-bones.glb | 1,430,708 | 69,582 | 177 nodes |
| head-ct.glb | 5,257,536 | 220,000 | 7 chunks welded; 111 islands <500 tris removed; skull, mandible + 4 small pieces kept |
| skull-photo.glb | 4,906,968 | 130,000 | seams welded, texture-aware decimation; 2048 JPEG texture embedded |

Both heads: +X rostral, +Y dorsal, centered, longest side scaled to 0.60 m (display scale; source units unreliable).
Neither head is yet aligned to the skeleton's skull.
