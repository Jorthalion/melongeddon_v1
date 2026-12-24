/**
 * Findings somebody has already looked at, so the checks fail only on something new: check -> sprite -> why.
 * Take a line out when its picture is replaced.
 */
type Seen = Record<string, Record<string, string>>;

/** Meant to be so. */
export const ACCEPTED: Seen = {
  unused: {
    "overflow/alcove.webp": "painted but held back on purpose (see DELIVERED in roomOverflow.ts)",
    "overflow/entry-arch.webp": "painted but held back on purpose (see DELIVERED in roomOverflow.ts)",
  },
  corners: {
    "door-reading.webp": "a square door frame, trimmed to its edges",
  },
  holes: {
    "anim/build-orrery.webp": "the gaps between its rings",
    "anim/orrery.webp": "the gaps between its rings",
    "trick-orrery.webp": "the gaps between its rings",
    "anim/build-press.webp": "the gaps in its wheel and frame",
    "anim/press.webp": "the gaps in its wheel and frame",
    "heavy-press.webp": "the gaps in its wheel and frame",
    "anim/build-pump.webp": "the gaps in its wheel and handle",
    "anim/pump.webp": "the gaps in its wheel and handle",
    "still.webp": "the gap through its left ring, and behind the clasp",
    "sig-pump.webp": "the gaps in its wheel and handle",
    "heavy-scope.webp": "the gaps between its legs and fittings",
    "sig-scales.webp": "the links of its chains",
    "sig-trebuchet.webp": "the gaps in its frame",
    "prop-sorting-cage.webp": "the mesh of its cage",
    "enemy-para.webp": "the gaps between its parachute's lines",
    "anim/enemy-para.webp": "the gaps between its parachute's lines",
    "enemy-squash.webp": "the gaps in its curled vines",
    "anim/enemy-squash.webp": "the gaps in its curled vines",
    "anim/pop-squash.webp": "the gaps in its curled vines",
  },
  specks: {
    "enemy-squash.webp": "its pollen",
    "anim/enemy-squash.webp": "its pollen",
    "fly-dragonfire.webp": "sparks",
    "fire-barrel.webp": "sparks from the muzzle",
    "fly-stomp.webp": "splinters",
    "prop-pipe.webp": "spray",
    "upgrade-splatter.webp": "splashes and seeds",
    "hive.webp": "the dotted trails behind its bees",
  },
  fringe: { "freeze-barrel.webp": "the frost along its top edge" },
  repeat: {
    "tile-floor-halldoors.webp": "a checked marble floor, each tile its own square",
    "tile-floor-greathall.webp": "a laid pattern of stars",
  },
  rooms: {
    "overflow: books-soaked-1": "only for blocked tiles in a layout the room doesn't have",
    "overflow: books-soaked-3": "only for blocked tiles in a layout the room doesn't have",
  },
};

/** Real, reported on December 23 2026, and waiting for new art or a decision. */
export const KNOWN: Seen = {
  unused: { "sig-post.webp": "nothing draws it: use it or take it out" },
  holes: {
    "prop-fountain.webp": "pinholes in the stone; too small to see on the board",
    "karl.webp": "pinholes in his armour; hard to see on the board",
  },
  specks: { "prop-stacks.webp": "faint crumbs just outside its outline, left as they were" },
  fringe: { "overflow/pump.webp": "a thin pale line along parts of its edge" },
  seam: { "tile-carpet.webp": "a faint step where one carpet tile meets the next" },
  repeat: {
    "tile-floor-basement-high.webp": "one bright plank in every tile",
    "tile-floor-basement-mid.webp": "one pale slab in every tile",
    "tile-floor-basement-low.webp": "one pale stone in every tile",
    "tile-floor-courtyard.webp": "one bright flagstone in every tile",
    "tile-floor-overflow.webp": "lamp and window reflections in every tile (painted floors cover it when they load)",
    "tile-floor-readingroom.webp": "a bright patch of parquet in every tile",
    "tile-floor-sorting.webp": "a strip of light in every tile: it reads as stripes",
    "tile-floor-compact.webp": "a brighter patch in every tile",
    "tile-floor-belltower.webp": "a brighter patch in every tile",
  },
};
