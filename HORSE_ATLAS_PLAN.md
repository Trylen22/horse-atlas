# Horse Atlas

## Working now

Choose **Examine** or press **E**. Shift+E retains the horse’s right turn. Skip either transition with Space or the skip button. Reduced motion also skips camera flights. Back to horse or Escape restores the previous camera and leaves the horse standing.

Search the 177 pieces by name, abbreviation, region or Latin term. A result flies to its side. Isolate a piece or region to see through overlapping anatomy. The separate skull view uses the Edinburgh CT. See About this model and [the segmentation report](docs/bones/REPORT.md) for limitations and credits.

## Alignment

The skeleton retains its supplied metre scale and identity transform. The lowest hoof sits at y=0, withers at 1.60 m, nose-to-tail midpoint at x=0, +X cranial, +Y dorsal and −Z left. The left camera looks from −Z toward the bounding-box centre. The horse camera follows the animal’s yaw and aims 0.17 m forward and 0.92 m above its root at the same framing distance. The raised head and limb proportions differ, so the meadow fades through black to a separate standing specimen. This is a visual handoff, with no bone-to-skin registration. The CT uses its own centred 0.60 m display scale.

## Next

1. Register landmarks in the square pose, bind the bones to the procedural rig and validate joint motion before freezing mid-stride.
2. Add missing anatomy, starting with splints, sesamoids and navicular bones. Review the thoracic count and fused elements with an anatomy instructor.
3. Add muscle layers with attachments and independent visibility.
