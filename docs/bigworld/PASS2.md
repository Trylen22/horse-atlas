# Horse Atlas · A second ride through the valley

From the storm gap, follow the painted arrows to the mill. Turn west there to find the homestead. The broken door hangs by one hinge, a saddle is still slung over the garden fence and someone has cut a J into the stone of the well.

[![The ruined cabin, old plough and well in early light](pass2/homestead-gold.jpg)](pass2/homestead-gold.jpg)

[The carved J](pass2/well.jpg) · [Saddle and garden](pass2/saddle.jpg) · [Bark stripped from the apple tree](pass2/bark.jpg)

## The ride in two lights

Each pair uses the same gameplay camera. Golden views use the low morning sun, with evening light in the two meadows, Granite Ridge and Hidden Valley. Times follow the in-game clock. [The pass 1 map](map.jpg) shows the trails and the main places.

| Stop | Day | Golden hour |
| --- | --- | --- |
| Home Farm | [Day](pass2/farm-day.jpg) | [Golden hour](pass2/farm-gold.jpg) |
| Storm gap | [Day](pass2/gap-day.jpg) | [Golden hour](pass2/gap-gold.jpg) |
| Old Mill | [Day](pass2/mill-day.jpg) | [Golden hour](pass2/mill-gold.jpg) |
| Covered bridge | [Day](pass2/bridge-day.jpg) | [Golden hour](pass2/bridge-gold.jpg) |
| Abandoned Homestead | [Day](pass2/homestead-day.jpg) | [Golden hour](pass2/homestead-gold.jpg) |
| Orchard Hill | [Day](pass2/orchard-day.jpg) | [Golden hour](pass2/orchard-gold.jpg) |
| Wildflower Meadow | [Day](pass2/meadow-day.jpg) | [Golden hour](pass2/meadow-gold.jpg) |
| Juniper Lake and marsh | [Day](pass2/lake-day.jpg) | [Golden hour](pass2/lake-gold.jpg) |
| Willow Creek | [Day](pass2/creek-day.jpg) | [Golden hour](pass2/creek-gold.jpg) |
| West ford | [Day](pass2/west-ford-day.jpg) | [Golden hour](pass2/west-ford-gold.jpg) |
| South ford | [Day](pass2/south-ford-day.jpg) | [Golden hour](pass2/south-ford-gold.jpg) |
| North ford | [Day](pass2/north-ford-day.jpg) | [Golden hour](pass2/north-ford-gold.jpg) |
| Old Pine Forest | [Day](pass2/forest-day.jpg) | [Golden hour](pass2/forest-gold.jpg) |
| Lookout ruins | [Day](pass2/lookout-day.jpg) | [Golden hour](pass2/lookout-gold.jpg) |
| Granite Ridge | [Day](pass2/ridge-day.jpg) | [Golden hour](pass2/ridge-gold.jpg) |
| Upper meadow | [Day](pass2/upper-day.jpg) | [Golden hour](pass2/upper-gold.jpg) |
| Approach to the falls | [Day](pass2/approach-day.jpg) | [Golden hour](pass2/approach-gold.jpg) |
| Cascade Falls | [Day](pass2/falls-day.jpg) | [Golden hour](pass2/falls-gold.jpg) |
| Plunge pool | [Day](pass2/pool-day.jpg) | [Golden hour](pass2/pool-gold.jpg) |
| Rock passage | [Day](pass2/passage-day.jpg) | [Golden hour](pass2/passage-gold.jpg) |
| Hidden Valley | [Day](pass2/hidden-day.jpg) | [Golden hour](pass2/hidden-gold.jpg) |

[![Spray and rings of foam at the foot of Cascade Falls](pass2/pool-day.jpg)](pass2/pool-day.jpg)

At the falls, the streaks accelerate as the water drops. The mist and individual drops drift out over expanding foam rings. There is a dry shelf behind the sheet. Follow the bend in the rock to reach the flowering tree.

[Hidden Valley at dusk](pass2/dusk.jpg) · [From the lookout](pass2/view.jpg) · [Juniper Lake at night](pass2/midnight.jpg) · [Phone framing](pass2/phone.jpg)

## Contact and navigation

Merged local main at `65756fe`. The import map versions every valley module, including [the waterfall](../../cascade.js) and [particle effects](../../effects.js). The saved pose takes precedence over the opening run. The louder ambient mix and recorded neigh play alongside the stream and hoof sounds.

The same swept bone probes used at the farm now test nearby solid shapes. A 32 m spatial grid registers the shapes with the site or scenery batch that owns them and removes them on eviction. Slopes use the horse’s level simulation frame during the fall and get-up, then place the pose back on the local tangent. The contact shapes approximate curved stone, rubble and timber with boxes. Small gravel and flowers are passable.

The walking test stopped at the bridge rail without a tumble. At speed, the bridge and cabin produced falls, and the mill, lookout and a streamed boulder produced shorter recoveries. All six runs ended at a stand. The assist test checked braking with nobody driving, then verified that a selected gait, held steering, a commanded turn or switching assist off each disable guidance. Both the farm-to-lake ride and the winding passage cleared with the streamed contact shapes loaded.

The original [farm regression suite](../../tests/ragdoll.py) completed 36 clean canter jumps, checked hurdle, barn and perimeter impacts, and measured 60 fps during a fall and get-up. Examine and the open pasture night test passed. The smoke test covered every trail centreline, the gap, bridge and ford, a slope jump, Examine and return, checkpoint recovery, and the phone menu and farm reset.

## GPU comparison

Python Playwright launched installed Chrome with `channel="chrome"` and `args=["--use-angle=gl","--enable-gpu"]` at [the worktree server](http://127.0.0.1:8445/). ANGLE reported the NVIDIA GeForce RTX 4070 Laptop GPU with OpenGL. Each four-second sample used a stationary horse, moving sun, pixel ratio 1 and a 1600 × 960 viewport, except the 390 × 844 phone view. A separate touch run at pixel ratio 2 checked Walk, holding and releasing the steering button, Stand and the menu. Both phone checks use the laptop GPU. Actual handset performance remains unmeasured.

| View | Pass 1 fps | Pass 2 fps | Pass 1 draws/frame | Pass 2 draws/frame |
| --- | ---: | ---: | ---: | ---: |
| Home Farm | 60 | 60 | 129–137 | 134–142 |
| Old Mill and bridge | 60 | 60 | 185–189 | 197–201 |
| Wildflower Meadow | 60 | 60 | 100 | 108 |
| Old Pine Forest | 60 | 60 | 110 | 114 |
| Cascade Falls | — | 60 | — | 166 |
| Dawn marsh | — | 60 | — | 125 |
| Hidden Valley at dusk | — | 60 | — | 112–119 |
| Dawn marsh, phone viewport | — | 60 | — | 100 |

Draw counts sum Three.js counters across explicit scene renders, including reflections and occasional farm shadow projections. Three.js resets the counter after internal shadow passes. The figures describe the sampled views. Frame times during streaming and site construction can vary.

## Three laps

The [test](../../tests/bigworld.py) relocates the live rig along the same 9,447 m cross-country circuit as pass 1, up to 16 m per two frames, with 20 frames per stop and 80 more at the farm. This accelerated route crosses impassable terrain. Separate rides exercise movement and steering. Chrome collects garbage four times with three frames between collections. Backing storage includes ArrayBuffers. Position checks verify each stop. Automatic idle moves are off during the study so a long rest cannot hold the horse at an earlier stop. Three.js reports resource counts. VRAM usage in bytes was unavailable.

| At the farm | Heap MiB | Backing MiB | Geometries | Textures | Programs | Terrain / vegetation cells |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pass 1 before | 12.20 | 33.07 | 45 | 10 | 33 | 76 / 68 |
| Pass 1 lap 2 | 12.51 | 32.73 | 45 | 10 | 33 | 76 / 72 |
| Pass 2 before | 12.75 | 51.24 | 47 | 10 | 35 | 76 / 68 |
| Pass 2 lap 1 | 13.13 | 51.26 | 48 | 10 | 36 | 78 / 72 |
| Pass 2 lap 2 | 13.28 | 51.25 | 48 | 10 | 36 | 78 / 72 |
| Pass 2 lap 3 | 13.33 | 51.37 | 48 | 10 | 36 | 78 / 72 |

The new baseline costs **18.17 MiB more backing storage** than pass 1. The largest permanent additions are the folded ranges and the distant tree line. From lap 1 to lap 3, heap rose 0.20 MiB and backing storage rose 0.11 MiB. GPU resource counts and cell counts held steady across all three returns. The pass 1 report only lists the first two returns.

To repeat the measurements and checks from this worktree, leave port 8445 serving this folder and run the following commands. The photo run replaces the pass 2 captures.

```sh
python3 tests/bigworld.py benchmark
python3 tests/bigworld.py smoke contacts ride
python3 tests/bigworld.py photos
```

## Next ride

The rope, horseshoe, chewed bark and carved J are scenery. The clue trail still needs discovery and persistence. The journal needs collectible pages, equine anatomy and behaviour notes linked to Examine, and a place in the menu to reread them. Juniper, the herd and foal, their late-day arrival, their reaction to a gallop and the quiet nose-to-nose encounter remain for the next pass.
