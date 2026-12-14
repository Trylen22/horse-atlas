# Horse Atlas · Beyond the north rail

[![Looking north from the pier at Juniper Lake](north.jpg)](north.jpg)

The trees on the opposite shore now match the ones you ride through. On Granite Ridge you can pick out the ruined tower roughly **750 m** away, to the left of the horse. All eight [PASS2](../bigworld/PASS2.md) camera stops held **60 fps** in the final comparison.

| Same camera and time of day | Starting revision | Refined |
| --- | --- | --- |
| Across Juniper Lake | [Before](before-north.jpg) | [After](north.jpg) |
| Granite Ridge looking west | [Before](before-ridge.jpg) | [After](ridge.jpg) |
| From the lookout | [Before](before-view.jpg) | [After](view.jpg) |
| Mist on the marsh | [Before](before-marsh.jpg) | [After](marsh.jpg) |

## Four stops worth making

- **Barrel weave.** Leave through the storm gap. Just over the rise, look [right of the mill trail](approach.jpg). Cross between the blue flags and follow the worn line through five pairs of drums, then through the far blue flags. The lane runs 108 m uphill. Turn around to try it downhill.
- **Meadow logs.** East of Juniper’s circle, on the south side of the wildflower trail, three pine logs lie across a 120 m track. Jump between the flags. At a steady canter, try Space about 4½ m before each log. The normal collision rules apply.
- **Juniper Lake.** Walk out along the pier and wait. Watch the [herons fish](fish.jpg) among the rushes. Come in at a trot or faster and they [lift off](flight.jpg), circle the water and settle again.
- **Granite Ridge.** From the end of the path, follow the [stone cairns](cairns.jpg) east. The logging crew’s whiteboard makes a little more sense up here. Stand still in daylight for a few seconds. [See what comes back](hat.jpg).

| [Barrel weave](barrels.jpg) | [Meadow logs](logs.jpg) |
| --- | --- |
| ![The start above the farm](barrels.jpg) | ![The three fences in the meadow](logs.jpg) |

[![Clearing the first pine log at a canter](jump.jpg)](jump.jpg)

Both lanes run in either direction. A bell sounds at the start, at each clean gate and at the finish. The [boards](board.jpg) at both ends show the last result and the best time. Missing a gate, doubling back or crashing ends the attempt. A best time stays in this browser under its own key, separate from Juniper’s story. No course controls or timers were added to the play screen.

## What changed in the renderer

- A single seeded planting plan now drives two instanced canopy draws, oak and pine, and the streamed trunks and collision checks. Previously the local trees faded at 258–346 m into an unrelated scatter of spruce. The two canopy draws use a position, height and tint per tree. Only nearby trees get extra crossed planes, branches and shadows.
- The barn, mill and bridge, homestead, tower and waterfall switch to simplified silhouettes at 310 m. Each distant site uses one independently culled batch. The detailed sites keep their existing streaming radii. The normal fog limit moves from 386 to 840 m. Distant terrain, trees and silhouettes have their own gradual haze. The camera far plane stays at 8 km.
- The mountain backdrop shares vertex buffers across 12 sectors. Flowers are culled in 32 m patches and stay out of the reflection pass. The near foliage and stone batches stop drawing beyond their fades. The terrain grid, grass density settings and render resolution are unchanged.

## GPU comparison

Python Playwright ran installed Chrome on the [existing worktree server](http://127.0.0.1:8450/) with `channel="chrome"` and `args=["--use-angle=gl","--enable-gpu"]`. WebGL reported ANGLE on the NVIDIA GeForce RTX 4070 Laptop GPU, OpenGL ES 3.2. The phone figure is a **390 × 844 viewport on that GPU**. Desktop was 1600 × 960. All samples used pixel ratio 1.

The table pairs a repeat of starting commit `0269975` with the finished build. The test serves the original HTML and changed modules from Git through Playwright, leaving the worktree in place. Each stop uses the PASS2 position, camera, time of day, stationary horse and moving sun. Four seconds of animation frames follow warm-up. Mean frame interval was **16.67 ms before and after at every stop**.

| View | fps before → after | GPU median ms | GPU p95 ms | Draws per frame | Triangles, millions |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home Farm | 60 → 60 | 3.65 → 3.30 | 4.68 → 4.36 | 136–144 → 110–118 | 1.80 → 1.50 |
| Old Mill and bridge | 60 → 60 | 3.60 → 3.38 | 4.45 → 4.46 | 206–210 → 152–156 | 2.21 → 1.73 |
| Wildflower Meadow | 60 → 60 | 6.37 → 3.68 | 7.86 → 4.80 | 113 → 94 | 4.05 → 1.73 |
| Old Pine Forest | 60 → 60 | 3.63 → 2.56 | 4.63 → 4.20 | 122 → 96 | 1.67 → 1.46 |
| Cascade Falls | 60 → 60 | 5.73 → 3.89 | 6.52 → 4.72 | 171 → 128 | 2.75 → 2.25 |
| Dawn marsh | 60 → 60 | 3.44 → 3.54 | 4.43 → 4.16 | 128 → 124 | 2.14 → 1.92 |
| Hidden Valley at dusk | 60 → 60 | 6.77 → 5.46 | 7.69 → 6.00 | 158 → 144 | 4.57 → 2.83 |
| Dawn marsh, phone | 60 → 60 | 2.68 → 2.64 | 3.74 → 3.37 | 102 → 101 | 1.99 → 1.70 |

GPU times sum asynchronous `EXT_disjoint_timer_query_webgl2` queries around each explicit Three.js render in a frame, including reflections and farm shadow projections. Frame intervals come from animation timestamps. Three.js counters reset after internal shadow passes. Triangle figures show medians.

The desktop marsh median increased 0.10 ms. Its p95 fell 0.27 ms. GPU clocks and other load were uncontrolled. For context, the first run before editing also held 60 fps throughout, with median GPU times of 4.18, 3.04, 3.84, 3.04, 3.68, 3.23, 4.83 and 3.19 ms in table order. An intermediate phone build measured 59.5 fps before the mountain culling change. The most consistent results are the frame rate and reduced geometry at all eight stops. These samples cannot establish frame pacing during every streaming transition or on a physical phone.

## Streaming and riding checks

The [PASS2 circuit](../../tests/bigworld.py) covers 9,447 m per lap, relocating up to 16 m every two frames. Chrome collected garbage four times at each farm reading. This run started at the farm without the initial eight camera stops, so the first lap also warmed up the site materials.

| At the farm | JS heap MiB | Backing MiB | Geometries | Textures | Programs | Terrain / scenery cells |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Start | 13.75 | 45.08 | 60 | 16 | 32 | 76 / 68 |
| Lap 1 | 15.92 | 45.53 | 59 | 17 | 44 | 78 / 72 |
| Lap 2 | 16.15 | 45.59 | 59 | 17 | 44 | 78 / 72 |
| Lap 3 | 16.17 | 45.56 | 59 | 17 | 44 | 78 / 72 |

From the first return to the third, heap grew 0.25 MiB and backing storage grew 0.03 MiB. Resource and cell counts were steady. Backing storage includes ArrayBuffers. These figures do not measure VRAM.

- The new [ride tests](../../tests/refine.py) drove the actual gait, steering, jump and collision code at a fixed 60 Hz. The canter runs took 20.31 and 19.90 seconds through the barrels and 20.43 and 20.27 seconds over the logs. All four runs finished cleanly and each best time survived a reload. A separate real-time ride using 4 and Space cleared all three logs and put 20.43 s on the board.
- The lake test saw a fish and then spread wings on a faster approach. At the ridge the bird arrived when the horse stood still and left when the horse moved away.
- The existing valley tests covered trail centrelines, the storm gap, bridge, ford, slope jump, assist, contacts, checkpoint reload, phone reset, the farm-to-lake ride and the winding passage. The farm tests recorded 36 clean canter jumps, 60 fps during recovery, and a successful Examine round trip.
- The time-of-day tests passed on desktop and a touch viewport. Gus completed both encounters at the mill. Pip appeared only at night, waited for the journal to close and advanced on N. All 13 Pip audio requests returned HTTP 200.
- The repaired rail already opened below 6.5 m/s on the starting branch. The old story test expected a collision at a 6 m/s canter. I updated that test to allow a run-up and request gallop. A separate test confirmed that gallop meets the closed gate, canter passes, and resetting the story restores the broken rail.

The story checks passed in two parts. The first collected all eight pages and ten clues, reloaded them and opened the four anatomy links. After an interrupted combined rerun, the ending test loaded those same page and clue IDs. It verified the herd at dusk, flight from a gallop, a wary trot, the walking approach, nose contact, the nicker and paper sounds, the last page, Juniper at home, journal text, the gate and story reset.

## Repeat the checks

Run from this worktree with port 8450 already serving it. The `photos` commands replace the four view comparisons. The baseline option reads Git objects directly and needs no second server.

```sh
python3 tests/refine.py benchmark before
python3 tests/refine.py benchmark
python3 tests/refine.py photos before
python3 tests/refine.py photos
python3 tests/refine.py ride
python3 tests/refine.py checks
```

For the existing regression suites, the runner substituted port 8450, redirected captures to a temporary folder and read the Pip setup from this worktree’s `tests/story.py`. The memory run used the lap section of `tests/bigworld.py benchmark`.
