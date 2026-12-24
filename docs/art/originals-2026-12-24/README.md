# Pictures as they were before the repair of December 24 2026

Untouched copies of seven sprites whose dark paint had gone clear together with their black background.
`scripts/repair-cutouts.py` reads them and writes the repaired ones to `public/sprites`. Nothing here is shipped.

| Picture | Where it came from |
| --- | --- |
| `still`, `prop-stacks`, `fire-barrel`, `freeze-barrel`, `tile-shelf` | Added as PNG in 2130282 (November 4 2026), made WebP in 7feb1dc (November 5; both barrels halved in size). The PNGs have the same damage. |
| `anim/still` | Rendered in Blender from `still.webp` by `scripts/animate-sprites.py`, 1a84cdc |
| `anim/build-still` | The same, 1ab653a |

To undo a repair, copy the picture back over the one in `public/sprites`, or revert its commit.
