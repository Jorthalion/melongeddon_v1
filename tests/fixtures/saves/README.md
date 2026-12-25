# Saves from older versions

Each file is one browser's `localStorage`, written by the version of the game named in it (`commit`, and `release` if it was one). `tests/save-compat.test.ts` loads them all into the current code. Don't edit them by hand.

- `<commit>-profile.json`: that version played a won Midnight, a won Overflow and part of an Endless night from nothing.
- `<commit>-<night>.json`: a night in play. The night is under `melongeddon-run`.
- `<commit>-room-<room>.json`: a Midnight in a room with fruit of its own, saved with some of that fruit still to come.

| Commit | Date | What it is | Profile | Nights |
|---|---|---|---|---|
| 7613ea0 | 2026-11-07 | v0.1.0 | yes | - |
| ecffa04 | 2026-11-08 | v0.2.0, keeper levels | yes | - |
| 714814c | 2026-11-11 | v0.5.0, last without a save version | yes | - |
| 02746bc | 2026-11-16 | v0.6.0, Grand Catalogue | yes | - |
| 0abc94b | 2026-11-25 | v0.6.1 | yes | - |
| bc90140 | 2026-11-26 | master | yes | - |
| 298cd3f | 2026-11-27 | first version that can save a night | - | 5 (no Acquisitions yet), 5 rooms |
| 21b1946 | 2026-11-29 | Acquisitions on dev | - | 7 |
| 9fcedcc | 2026-12-06 | just before the upgrade-offer change (928fe5f) | - | 7 |
| c40bc75 | 2026-12-06 | Meridian Nexus | - | 7 |
| 7309906 | 2026-12-21 | origin/dev on 2026-12-23 | yes | 7 |
| 35fc488 | 2026-12-23 | dev, just before saves were checked part by part (3fffb05) | - | 7, 5 rooms |

Made by `make-saves.mjs`, which runs the old version's own engine. A simple bot plays. By hand: seeds and stacks are topped up between waves, fruit are weakened after wave 6, seeds are set to 137 before a night is saved, and the night files start from a made-up profile (900 XP a keeper, every catalogue room) so any keeper and room can be played.

To add a version, from the repo root:

```bash
mkdir -p ../old && git archive <commit> src package.json | tar -x -C ../old
node --experimental-strip-types tests/fixtures/saves/make-saves.mjs ../old <commit> <date> run
node --experimental-strip-types tests/fixtures/saves/make-saves.mjs ../old <commit> <date> rooms "" late
```

Add one whenever a release goes out, and before any change to what a night saves.
