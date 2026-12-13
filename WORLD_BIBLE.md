# Horse Atlas: The Valley (world bible)

One continuous, hand-authored world. No separate "Explore mode": the farm is just where you start. You leave it through a
**broken section of the paddock fence** on the north side and the land opens up. Everything (farm, jumps, barn, day/night,
sounds, ragdoll, Examine) lives in this one world.

## Scale
- Playable land about **3 km × 3 km** (the horse gallops ~10 m/s: about 5 minutes edge to edge, ~1 minute between major
  places). Scale matters: distances should feel like a real valley, not a park.
- Boundaries are natural, never invisible walls: a mountain ring to the north and east, a river gorge on the west, a long
  stone wall and dense old forest to the south. Beyond them: far terrain and skyline only (cheap, never walkable).

## Map (rough layout; north is up)

```
                 Granite Ridge (high ridgeline, snowmelt streams)
   Lookout ruins ▲                          ▲ Hidden Valley (behind the waterfall)
        |                                   |
   Old Pine Forest ── logging trail ── Cascade Falls ── upper meadow
        |                                   |
   Wildflower Meadow ── Juniper Lake & marsh ── Willow Creek (fords)
        |                    |                     |
   Abandoned Homestead ── Old Mill & covered bridge ── Orchard Hill
        |                    |
   Stone wall / south forest ── HOME FARM (start; broken fence on the north side)
                              west: river gorge
```

### Places (each must be visually distinct and worth riding to)
1. **Home Farm.** The current paddock, barn and jumps, unchanged; a broken top rail and leaning posts on the north fence make
   the gap. A worn hoof path leads through it.
2. **Old Mill & covered bridge.** Stone mill with a turning wheel on Willow Creek; covered timber bridge; millpond; ducks.
3. **Abandoned Homestead.** Collapsed cabin, rusted plough, overgrown garden, a well, an old saddle on a fence.
4. **Orchard Hill.** Rows of old apple trees on a slope; a picnic bench at the top with a view back to the farm.
5. **Wildflower Meadow.** Wide open galloping ground; colour drifts of flowers; bees/butterflies; the best gallop in the game.
6. **Juniper Lake & marsh.** Reflective lake, reeds, boardwalk, cattails, herons; mist at dawn.
7. **Willow Creek.** Meandering creek with shallow fords the horse can cross (splash sound, slower pace).
8. **Old Pine Forest.** Tall, dim, quiet; logging trail with stumps and a log pile; shafts of light; owls at night.
9. **Lookout ruins.** A stone tower stump on the ridge with the view over the whole valley at sunset.
10. **Cascade Falls.** A tall waterfall into a pool; spray, rainbow in the afternoon sun.
11. **Hidden Valley.** Behind the waterfall, through a narrow rock passage: a small secret grass valley. This is where the
    story ends.

## The story: "Juniper"
Years ago the farm's old mare, **Juniper**, broke through the north fence during a storm and never came home. The family
assumed she was gone. She wasn't: she found the Hidden Valley and lives there with a small herd (and a foal).
- The broken fence at the farm **is the storm gap**. The first clue is a frayed red halter rope caught on the broken rail.
- **Clues along the way** (6–8, gentle, discoverable by noticing, never quest markers): hoofprints by a creek ford, a
  horseshoe nailed above the mill door ("J"), a chewed apple tree on Orchard Hill, a tuft of chestnut tail hair on a
  pine trunk, a carved "J" on the homestead well, a hoof trail in the marsh mud at dawn, a red thread caught behind the
  waterfall.
- **Journal pages**: the farm owner's old journal, a page found at each major place, telling the farm's history and the
  search for Juniper (short, warm, a little sad). Each page also slips in one real equine anatomy/behaviour fact that ties
  to the atlas (e.g. hoof growth, why horses sleep standing (stay apparatus), how a horse's eyes see nearly 350°).
  A small "Journal" in the ≡ menu collects found pages.
- **Hard to find**: the waterfall passage is only visible up close; Juniper's herd is only in the valley from late afternoon
  to dawn; they spook and move off if you gallop in; walk in slowly and Juniper lifts her head, nickers and comes to you.
  The ending is quiet: she touches noses with your horse; the foal follows; the last journal page. Optional: then Juniper
  shows up at the home farm paddock afterwards.
- Tone: warm, a little mysterious, never scary. This is a gift for a vet student.

## Feel
Natural palette, golden-hour light, wind in grass, birds by day and crickets/owls by night, water sounds near water.
Every few hundred metres there should be something to notice. No empty green plains: vary terrain (rolling hills, gullies,
rock outcrops, single old trees, fences, hay bales, stone walls, paths that lead somewhere).

## Tech (must)
- **Chunked terrain** streamed around the horse (e.g. 64–128 m tiles), heightfield with geometric LOD (quadtree/geomorph or
  clipmap), skirts to hide cracks; distant terrain as one low-res mesh. Terrain height drives the horse, the jumps and the
  camera.
- **Streaming**: props/vegetation per chunk, created/disposed by distance (work spread over frames or a Web Worker);
  instanced grass only near the horse; trees as instanced meshes near, impostors/billboards far; frustum culling; shared
  materials; fog/haze hides the streaming edge.
- **Budgets**: 60 fps on the RTX at 1600×960; usable on phone size; draw calls reported; memory steady while riding across
  the map (no leaks: check after a full lap).
- **Save** where the horse is and which clues/pages are found (localStorage), with a "start at the farm" option.
- Keep all existing features working; the old `?map=explore` can redirect into the new world (or be retired).
