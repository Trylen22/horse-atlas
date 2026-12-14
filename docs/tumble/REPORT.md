# Horse Atlas tumble tests

Chrome ran through Python Playwright on the NVIDIA GeForce RTX 4070 Laptop GPU at http://127.0.0.1:8452/. The rides used the setup and positioning helpers from `tests/vetbill.py` with steering assist off.

## Replay

The camera follows the bone and local offset of the highest-ranked hit on the interpolated rig. The approach uses recorded durations, with a critically damped aim and an orbit from the clearer side of the impact. The X-ray takes over at the held frame. A full five-second tumble can use up to 340 recorder slots to retain its approach.

| Run | Approach | Close | X-ray | Exit |
|---|---|---|---|---|
| Paddock, right hind pastern | [Wide](fence-wide.jpg) | [Break](fence-break.jpg) | [X-ray](fence-xray.jpg) | [Wide](fence-out.jpg) |
| Mill, head | [Wide](mill-wide.jpg) | [Break](mill-break.jpg) | [X-ray](mill-xray.jpg) | [Wide](mill-out.jpg) |

Both recorded moves covered 6.5 m to 3.75 m horizontally. Sightlines use nearby collision boxes and sampled terrain. Decorative geometry without a contact box can still appear in front of the camera.

## Trips

With wrecks enabled, obstacles up to 1.23 m high can trip the horse. The solver keeps momentum above the contact, supports joints on top, and lets them drop on the far side. Tall posts, walls and the paddock boundary still block travel. Round or sloped shapes use approximate boxes. Rocks use two tiers measured from the rotated mesh.

| Ride | Observed |
|---|---|
| Gallop east from (16, 0) | Right fore cannon caught the [upper rail](rail-trip.jpg). The torso [passed the jump](rail-over.jpg). |
| Gallop west from (11, −24.98) | Left fore cannon caught the [lower bale](bale-trip.jpg). He [pitched onto the stack](bale-over.jpg). |
| Gallop east from (−837, −1215) | He [cleared the log](log-over.jpg) and travelled about 3.5 m beyond it by 0.8 s. Walking the same line gave a stumble and recovery. |
| Other fixtures | [Barrel beside the flagpole](barrel-over.jpg) and [trough beside the stable](trough-over.jpg) |

## Landings

The jump arc and takeoff-to-landing slope determine touchdown speed. Each foot leaves a scuff on soft ground. The bridge, pier, barn floor and water are excluded. Ragdoll falls use the ground-contact speeds already logged by the solver.

A [full jump](landing-dust.jpg) gave four [hoof scuffs](scuffs.jpg) and a peak camera dip of about 2.3 cm. Both the [light jump](landing-light.jpg) and the [reduced-motion run](landing-reduced.jpg) gave zero camera dip. A [fall after clipping the jump](landing-fall.jpg) also triggered dust and camera motion.

Playwright also recorded calls to the existing audio player. Both full jumps played `land` at volume 0.70 plus a thud, alternating `thud_a` and `thud_b`. The lighter jump played `land` alone at 0.50.
