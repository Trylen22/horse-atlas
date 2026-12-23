# Horse Atlas (private study build for Brooke)

- Front: the procedural horse from liangforstudy/fireship-fable-5-2-horse-with-addons (MIT for the additions;
  core horse extracted from typescript.dev, Fireship's realistic horse video).
- Examine: anatomical horse built on open scans (credits below), filled in phase by phase.

## The valley

You are the new farm horse. Juniper, an old chestnut mare, got out in November, and people keep seeing her. Answer the phone at the farm and find her.

- **Riding:** the gait bar or W and S set the pace, the arrows or A and D turn, Space jumps, and holding Stand or S backs him up. He swims in deep water.
- **The story:** ten missions, with letters and notes to read in between. The yellow diamond on the map is what comes next.
- **The stable:** walk up to the barn at the farm and open it to choose who to be: the gelding, six boarders or the dog.
- **Getting about:** a steam train goes round the lake twice a day and stops for a horse. There is an old car under a tarp, a boat adrift by the pier, and a green pipe where no pipe should be.
- **Everything else:** nobody will tell you to do it. The dog has buried seven bones and forgotten where. People ring. Ask at the outhouse. Look at the oak, the church and the windpump, and look up now and then.

Your place is saved in this browser. **Start at the farm** in the ≡ menu takes you home.

The [Pass 1 field notes](docs/bigworld/PASS1.md) include a labelled map, location screenshots, GPU measurements and the remaining work.

## Credits
- Horse page base: https://github.com/liangforstudy/fireship-fable-5-2-horse-with-addons (MIT), typescript.dev / Fireship.
- The six boarders in the stable (Biscuit, Copper, Midnight, Pewter, Custard, Patches): horse model, coats and hair by Fireship, from
  https://www.terminal.dev/. Fireship's code is in `fireship.js` and `fireship-body.js` and nowhere else; the page carries no license. `guest.js` fits
  it to our horse's bones.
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

The Labrador is "Realistic Labrador - Rigged & Animated" by FeralMotion (Fab), free to use in projects; its files may not be redistributed by themselves. `assets/dog/labrador.glb` is that model with textures reduced for the web. 

With the Lab selected, Examine (E) freezes him on the frame he is in and opens a study view built like the horse's: his coat becomes a shell and the [Canine Head Atlas](https://trylen22.github.io/canine-head-atlas/) is shown inside his head, in that pose. The atlas content is ported into this repo:

- `assets/canine/skull.glb`: the atlas's CT skull (14 named bone regions and the mandible), reduced from 326k to 147k triangles and 6 MB to 1.5 MB with `blender -b -P tools/canine_skull.py -- <atlas>/assets/skull.glb assets/canine/skull.glb`.
- The body skeleton is modelled in this repo, in code, from the standard descriptions of canine osteology (no scan, no downloaded mesh): `canine/sdf.js` is the modelling kit (tapered rods, ellipsoids and outline plates blended and cut as distance fields, then meshed), `canine/bones.js` the bones, `canine/skeleton.js` where each sits in this dog and which rig joints carry it (the numbers are in `buildBody.LAYOUT`). 202 bones, each its own mesh: 7 cervical, 13 thoracic, 7 lumbar, the sacrum, 20 caudal vertebrae; 13 pairs of ribs with costal cartilages, 8 sternebrae; scapula, humerus, radius, ulna, 7 carpals, 5 metacarpals and 14 phalanges a side; ilium, ischium, pubis, femur, patella, tibia, fibula, 7 tarsals, 4 metatarsals and 12 phalanges a side. Limb bones are pinned at joint centres carried by the two rig joints that meet there, vertebrae take the weights of the skin over them. It is a study model: proportions follow this game model, small features are simplified, and it should be checked against course material. `tests/lab-skeleton.py` photographs it (docs/world/lab-skeleton) and checks the flow.
- `data/canine/`: the 272 terms, their pins, and the 115 soft-tissue records (muscles, nerves, vessels, glands, eye, tongue, larynx, ear), copied as they are.
- `canine/builders.js`, `models.js`, `materials.js`, `tissue.js`: the atlas's structure builders, unchanged. `canine/content.js` and `canine/stage.js` are its loading, layers, selection and picking; `canine/study.js` is the page, the shell and the registration of the skull to his `head` and `jaw` bones (the numbers are in `FIT` there).
- Layers as in the atlas: bone; nerves and blood vessels, superficial and deep; muscles and other structures, superficial and deep.
- Not ported: the bisected, tray and calvaria-off views, the quiz, the baked skull shading, and the outlined patches of openings. The panel links to the full atlas for those.

Sources and credits for that content:

- Skull and mandible: "Dog Skull", CT scan, NIH 3D Print Exchange 3DPX-000282 (public domain), decimated, split into cranium and mandible, and scaled to Labrador proportions.
- Bone regions: fitted from the segmented cranium of specimen CUHL 9 (Cornell University veterinary teaching collection). Hooker WC et al. 2025, "Explodable 3D Dog Skull for Veterinary Education", *MorphoMuseuM* 11(4), M3#1858/1859, free for educational use. Only the labels were transferred; none of that specimen's geometry is included.
- Soft tissue: schematic study models after Evans & de Lahunta, *Guide to the Dissection of the Dog*, and Hermanson, de Lahunta & Evans, *Miller and Evans' Anatomy of the Dog*. Not dissection scans.
- three-mesh-bvh (MIT), loaded from jsDelivr, for draping the soft tissue on the bone and for picking.
- The skull is fitted to this game model's head (stretched 1.25 tall and 1.23 wide to fill it), not to a real dog.

With the site served on port 8444, `python3 tests/lab-study.py` runs the flow on desktop and phone and refreshes the [screenshots](docs/world/lab-study/).
