# Explore

[Ride from the crossroads](http://127.0.0.1:8442/?map=explore) or choose **Explore** in the View menu. The horse starts facing east. Follow the straight trail to Pip and Clover Hill, turn left for North Stable, turn right for the orchard, or turn around for Jump Run.

The pairs below show the same viewpoints at about 9:22 am and 6:06 pm on the in-game clock. Use **Time of day** to pause, scrub or play the cycle.

| Trail stop | Day | Dusk |
| --- | --- | --- |
| Crossroads | [Day](crossroads-day.jpg) | [Dusk](crossroads-dusk.jpg) |
| Pip | [Day](pip-day.jpg) | [Dusk](pip-dusk.jpg) |
| Clover Hill climb | [Day](hill-day.jpg) | [Dusk](hill-dusk.jpg) |
| Summit looking west | [Day](summit-day.jpg) | [Dusk](summit-dusk.jpg) |
| North Stable | [Day](stable-day.jpg) | [Dusk](stable-dusk.jpg) |
| Through aisle | [Day](aisle-day.jpg) | [Dusk](aisle-dusk.jpg) |
| Pip’s Orchard | [Day](orchard-day.jpg) | [Dusk](orchard-dusk.jpg) |
| Still Pond | [Day](pond-day.jpg) | [Dusk](pond-dusk.jpg) |
| Jump Run | [Day](jump-run-day.jpg) | [Dusk](jump-run-dusk.jpg) |

Press **N** or tap Pip’s speech bubble for another line. Approach the rails straight at a trot or faster for an automatic jump. **Space** starts a manual jump. Press **E** to study the skeleton and **Back to horse** to return.

## GPU check

With this worktree served on port 8442, run `python3 tests/explore.py`. It launches Chrome with ANGLE GL, checks for NVIDIA hardware and prints the temporary directory holding the run’s screenshots. The desktop viewport is 1600 × 960. The touch viewport is 390 × 844 at device scale 2. Both run on the host GPU.

The trail and aisle samples count animation frames over three seconds. The draw count is Three.js’s last rendered frame in each sample. It excludes separate passes such as the occasional scenery shadow projection.
