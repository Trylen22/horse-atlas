# Horse Atlas · The valley

Ride north through the broken rails just east of the barn. The first bend takes you past the pasture, then downhill to the covered bridge. Cross to reach Juniper Lake, turn west for the homestead, or head east toward the apple rows.

The browser remembers the last grounded position and heading every 2.5 seconds and on page exit. **≡ → Start at the farm** clears that checkpoint. Old `?map=explore` links open this same valley. The separate, featureless Open pasture is still available for free movement tests.

[![North-up shaded relief of the valley with the farm at the south end and Granite Ridge at the north](map.jpg)](map.jpg)

The map is a two-metre-per-pixel render of the elevation, water and biome fields. The gold lines follow the actual trail curves, with line widths exaggerated for legibility. The farm is at (0, 0) in metres. East is positive X and north is negative Z. The south wall and the foot of the northern mountains are roughly 2.9 km apart.

## The two detailed stops

[![Broken rails, leaning posts and the hoof trail leaving the farm](gap.jpg)](gap.jpg)

[Home paddock](farm.jpg) · [Braided halter rope and frayed ends](rope.jpg)

[![The mill and bridge from the southern approach](mill.jpg)](mill.jpg)

[Waterwheel and its reflection](wheel.jpg) · [Inside the bridge](bridge.jpg) · [Lamplight at dusk](evening.jpg)

The wheel turns on a projecting axle. Its two pegged rims carry 36 paddles. The timber crossing has a planked road, stone abutments and a roof held up by braced posts. There are ducks in the millpond and a small forged shoe above the mill door. Story collection comes later.

## The rest of the ride

These are first-pass landmarks. Each link opens a full-size Chrome capture.

| Place | X, Z in metres | What to look for |
| --- | ---: | --- |
| [Abandoned Homestead](homestead.jpg) | −904, −612 | Broken roof, well and overgrown plot |
| [Orchard Hill](orchard.jpg) | 757, −471 | Apple rows rising to a picnic bench |
| [Wildflower Meadow](meadow.jpg) | −870, −1240 | Long runs through yellow, white, purple and red flowers |
| [Juniper Lake](lake.jpg) | −96, −1240 | Marsh, cattails and a boardwalk on the south shore |
| [Willow Creek](creek.jpg) | 920, −1210 | Shallow gravel ford, slower steps and splashes |
| [Old Pine Forest](forest.jpg) | −866, −1860 | Logging track, cut stumps and stacked timber |
| [Lookout ruins](lookout.jpg) | −1040, −2360 | Broken circular tower on the high shoulder |
| [Granite Ridge](ridge.jpg) | −295, −2500 | Rocky crest below the northern snow line |
| [Upper meadow](upper.jpg) | 1080, −1880 | A second clearing east of the falls |
| [Cascade Falls](falls.jpg) | 480, −2040 | Cliff, plunge pool and a [roofed cleft behind the water](passage.jpg) |
| [Hidden Valley](hidden.jpg) | 480, −2330 | Sheltered grass and scattered trees beyond the cleft |

## How the ground works

- [valley.js](../../valley.js) defines the surface, four fords, physical boundaries and trail network. The bridge and boardwalk override the creek bed for hoof contact. The rig solves its legs in the original level frame and aligns to the local tangent. A jump follows the chord from launch to landing over uneven ground.
- [terrain.js](../../terrain.js) streams 96 m tiles, sampled every 1, 2, 4 or 8 m. Vertices blend toward the next coarser triangle before a change in topology. Skirts close mismatched edges. The single 16 m background survey cuts out cells as their replacements arrive. The grass shader samples a moving 73 × 73 grid with the same triangle diagonal. Eight-metre shifts reuse overlapping samples.
- [scenery.js](../../scenery.js) seeds instances by cell. Beyond the near trunks and crossed foliage planes, a camera-facing silhouette remains and fades into haze. The near and far batches have separate eviction radii. Tile and flower generators yield between batches. [landmarks.js](../../landmarks.js) loads the named sites by proximity. The original paddock fixtures stay resident.
- The moving sun or moon casts nearby shadows. The original farm projection runs only near the paddock. Within 59 m of a bank, a 640 × 384 mirrored camera renders nearby scenery for the water shader. Farther away the water takes its colour from the sky.

## Chrome GPU study

Python Playwright launched installed Chrome with `channel="chrome"` and `args=["--use-angle=gl","--enable-gpu"]`. WebGL reported an NVIDIA GeForce RTX 4070 Laptop GPU on ANGLE OpenGL. All four samples ran at **1600 × 960, pixel ratio 1** with the sun moving. The horse was stationary at each location. Each four-second sample counts animation frames and sums Three.js draw calls across explicit renders per frame, including the mirrored bank and occasional farm projection. Three.js resets its statistics after internal shadow passes, so these are renderer counters, not driver totals.

| View | FPS | Draws per frame |
| --- | ---: | ---: |
| Home Farm | 60.0 | 129–137 |
| Old Mill and bridge | 60.0 | 185–189 |
| Wildflower Meadow | 60.0 | 100 |
| Old Pine Forest | 60.0 | 110 |

The memory run moved the live rig around the valley on a 9,447 m circuit three times. It advanced at most 16 m every two frames, allowing 20 frames at each stop and another 80 back at the farm. This accelerated streaming test crosses country directly, including some impassable ground. The separate riding tests exercise actual controls and collision. Measurements are after four Chrome garbage collections with three frames between each. Backing storage includes ArrayBuffers. GPU resource counts come from Three.js and do not measure VRAM bytes.

| At the farm | JS heap, MiB | Backing storage, MiB | Geometries | Textures | Programs | Terrain / vegetation cells |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Before | 12.20 | 33.07 | 45 | 10 | 33 | 76 / 68 |
| Lap 1 | 12.38 | 32.78 | 46 | 10 | 33 | 78 / 72 |
| Lap 2 | 12.51 | 32.73 | 45 | 10 | 33 | 76 / 72 |
