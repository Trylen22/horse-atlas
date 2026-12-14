# Horse Atlas (private study build for Brooke)

- Front: the procedural horse from liangforstudy/fireship-fable-5-2-horse-with-addons (MIT for the additions;
  core horse extracted from typescript.dev, Fireship's realistic horse video).
- Examine: anatomical horse built on open scans (credits below), filled in phase by phase.

## The valley

Ride through the gap in the north fence beside the barn. The track leads to the covered bridge. Your position is saved in this browser. Choose **Start at the farm** in the ≡ menu to return home.

The [Pass 1 field notes](docs/bigworld/PASS1.md) include a labelled map, location screenshots, GPU measurements and the remaining work.

## Credits
- Horse page base: https://github.com/liangforstudy/fireship-fable-5-2-horse-with-addons (MIT), typescript.dev / Fireship.
- Skeleton: "Horse Skeleton" by SA Anatomy, Sketchfab, CC BY 4.0.
- Head CT: "Horse (Equus ferus caballus)", The University of Edinburgh Open.Ed; CT courtesy of Dr. Tobias Schwarz,
  adapted by Brian Mather, Royal (Dick) School of Veterinary Studies. CC BY 4.0.
- Photo skull asset: “Lebka koně – Horse skull” by matousekfoto, Sketchfab, CC BY 4.0.
- Gus (the miller) and his gun: "Dirt Farmer (rigged)" and "Double Barrel Shotgun", Sketchfab downloads, repainted
  flat and re-rigged at run time. Author and license to be confirmed (the zips carried no license file).
- Gus's walk and stance: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), subject 137 "Normal Walk" and
  "Normal Wait", BVH conversion by Bruce Hahne; retargeted by tools/mocap/bake.py (in the parent folder).

See [Horse Atlas plan](HORSE_ATLAS_PLAN.md) for controls and alignment. With the site served on port 8440, run `python3 tests/atlas.py` to refresh the [Chrome screenshots](docs/atlas/).

## The Lab

The Labrador is "Realistic Labrador - Rigged & Animated" by FeralMotion (Fab), free to use in projects; its files may not be redistributed by themselves. `assets/dog/labrador.glb` is that model with textures reduced for the web. With the Lab selected, Examine opens the [Canine Head Atlas](https://trylen22.github.io/canine-head-atlas/).
