# The Vet Bill: wrecks, X-ray, invoice

Hard collisions now end in a wreck: the horse goes down with his momentum, the wreck replays in slow motion, the
picture turns X-ray at the worst impact and shows what broke, and Dr. R. Reyes sends an itemized bill.

## What is in it
- **Falls** (`ragdoll.js`, `crash(A, boxes, impact, wild)`): above 5 m/s into anything fixed (or a front leg catching
  a rail above 5.2 m/s) he keeps his momentum, pitches, rolls toward the struck side, slides on turf with friction and
  stays loose until he stops. A trot bump is the old stumble and gets no bill. Wrecks: off restores the old collisions.
- **Injuries** (`injuries.js`): per body part, the speed at first contact, graded contusion < fissure < fracture <
  comminuted < open fracture; limb segments sometimes give a sprain or luxation instead. Names are verbatim from
  `data/bones.json` (64 bones reachable; `node tests/vetbill-names.mjs` checks them).
- **Visuals** (`wreck.js`): dust, blood (nosebleed for facial fractures; pool, spray and coat streak for open
  fractures), scraped hide, a broken limb segment at a wrong angle until the bill closes. Recorded, so the replay shows it.
- **Replay**: from 0.6 s before the first hit at 0.3x, side-on, letterboxed. Tap or Space skips.
- **X-ray** (`xray.js`, hooked in `index.html` as `wrecks.onPeak`): at the worst frame time slows to ~0.04x, the coat
  becomes a translucent film, the SA Anatomy skeleton is posed inside through the Examine registration, and up to three
  broken bones flash, crack and displace, labelled in English and Latin. Contusions stay on the bill only.
- **The bill** (`vetbill.js`, `vetbill.css`): a yellow carbon copy; up to five findings, farm call (after-hours at
  night), sedation, stall days, Gus Varga property damage at the mill, total, one handwritten note chosen by what
  happened. Tap a line: Examine opens on that bone.
- **Wall of Invoices**: the five most expensive bills (`localStorage.horseAtlasVetBills`), ≡ > Vet bills; the top three
  are pinned on the open barn door.

## Measurements (RTX 4070 laptop, 1440×900, capped 60)
| Run | Mean fps | 1% low |
|---|---|---|
| Gallop, no wreck | 59.8 | 59.5 |
| Trot bump | 60.0 | 59.5 |
| Fence wreck, replay, bill | 59.9 | 59.5 |
| Clipped jump | 57.1–59.6 | 30 (one hitch: first X-ray skeleton load) |
| Mill | 54.3–59.5 | 29.9 |
X-ray moment alone: 60 fps.

## Tests
- `python3 tests/vetbill.py [url]` (default :8448): trot bump (no bill), fence, clipped jump, mill, skip, wall, Examine
  from a bill, phone bill.
- `python3 tests/xray.py` (:8449 by default): the X-ray alone (`?xraytest`, key K).
- `tests/ragdoll.py` runs with Wrecks off.

## Known limits
- The injury model is a game model (impact speed × per-part fragility, fixed thresholds).
- bones.json has no separate nasal bone, tuber coxae or spinous processes; those go under skull, os coxae, vertebra.
- Ground blood partly hides in grass; coat marks are small flat planes.
- Wrecks start only from obstacles, not from falls on steep ground.
- Replay camera is fixed and can end up behind a building corner.
- The first X-ray loads the skeleton (one frame hitch); the open-fracture bloom draws through the far side.
- Shared change: `REC.hold` keeps the recorder running at canter+ and through a wreck.

Screenshots: `docs/vetbill/` (fence-*, clipped-jump-*, mill-*, trot-bump-tumble, vet-bills, reread, barn-door*,
examine-from-bill, phone-bill*) and `docs/xray/`.
