# The Overflow: painted room art

The Overflow is drawn as a room in layers (`src/game/drawRoom.ts`, `src/game/roomOverflow.ts`): floor, carpet runner, walls, props, light. Each piece below has a **slot**. Until its painting arrives, the slot draws a code stand-in, so pieces can arrive one at a time.

**To add a painting:**
1. Convert it to webp and save it as `public/sprites/overflow/<slot>.webp`.
2. Add `"<slot>"` to `DELIVERED` at the top of `src/game/roomOverflow.ts`.

Slots not in `DELIVERED` are never requested.

**Paste this style line at the start of every prompt** (the same one as `PROMPTS.md`, so the room matches the towers):

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark.

**Then add this room line:**

> A flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.

**Camera:** the same 3/4 top-down view as the towers, about 45° above and looking slightly down, lit from the upper left. Floor and decal pieces are seen straight down, with no perspective, so they tile.

**Format:**
- PNG at the size given, or larger at the same proportions.
- Transparent background unless marked *opaque*.
- One tile is 48 px on the board. Paint at 4× or more, since phones draw the board at up to 3× scale.
- Keep props darker and lower in contrast than the towers. Towers and fruit must stay the brightest things on the board.
- **Light:** keep the light in each painting soft and even, from the upper left. The game adds the lantern pools, the moonlight and the vignette itself, so don't bake in strong pools of light, glows or dramatic shadows. The style line's "warm candlelight" means warm colour, not a light source. Exceptions are things that are lights themselves: the candles, the desk lamp and the windows.

**Order:** make the art in five batches, and check each batch in the game before starting the next. That way a wrong angle, scale or style is caught before it spreads.
1. **Architecture:** `pump` and `pump-flywheel` first, since they set the standard for the rest. Then `wall-back`, `wall-side`, `window`, `alcove`, `pillar`, `entry-arch`, `ledge-front`.
2. **Surfaces:** `floor-1..4`, `runner`, `puddle-1..4`.
3. **Furniture:** `bookcase-soaked`, `bookcase-collapsed`, `desk-returns`, `chair-broken`.
4. **Small props:** `bucket`, `crate`, `candles`, `books-soaked-1..3`.
5. **Decals:** `book-floating-1..3`, `pages`, `grate`.

33 files in all.

| Slot | Size (px) | Transparent | View | Board size |
|---|---|---|---|---|
| floor-1 … floor-4 | 768 × 768 | opaque, seamless | straight down | 2 × 2 tiles |
| puddle-1 … puddle-4 | 1024 × 512 | yes | straight down | about 3 × 1.5 tiles |
| runner | 1536 × 384 | opaque, tiles along its length | straight down | 1 tile wide |
| wall-back | 2048 × 256 | opaque, tiles left–right | front-on, slightly from above | full width × 50 px |
| wall-side | 128 × 1024 | opaque, tiles up–down | straight down | 18 px × room height |
| window | 256 × 512 | yes | front-on | 38 × 40 px |
| alcove | 512 × 512 | yes | front-on | 70 × 42 px |
| pillar | 256 × 512 | yes | 3/4 | 30 × 64 px |
| entry-arch | 192 × 512 | yes | straight down | 24 × 72 px |
| ledge-front | 1024 × 64 | opaque, tiles left–right | front-on | full width × 14 px |
| pump | 1536 × 1024 | yes | 3/4 | 3 × 2 tiles |
| pump-flywheel | 512 × 512 | yes | face-on | 38 px across |
| bookcase-soaked | 512 × 640 | yes | 3/4 | 1 tile (stands taller) |
| bookcase-collapsed | 1024 × 512 | yes | 3/4 | 2 × 1 tiles |
| desk-returns | 640 × 576 | yes | 3/4 | 1 tile |
| bucket | 384 × 384 | yes | 3/4 | 0.7 tile |
| crate | 448 × 448 | yes | 3/4 | 0.9 tile |
| candles | 512 × 544 | yes | 3/4 | 1 tile |
| chair-broken | 512 × 512 | yes | 3/4 | 1 tile |
| books-soaked-1 … 3 | 512 × 512 | yes | 3/4 | 1 tile |
| book-floating-1 … 3 | 256 × 256 | yes | straight down | about 0.4 tile |
| pages | 256 × 256 | yes | straight down | about 0.25 tile |
| grate | 384 × 256 | yes | straight down | about 0.6 tile |

**Do not paint into any piece:**
- the carpet's route, entry or exit;
- towers or fruit;
- anything that reads as an obstacle on an open floor tile.

Floor pieces must look flat, so no one mistakes them for a blocked tile.

---

## Floor

### floor-1, floor-2, floor-3, floor-4: wet floorboards (opaque, seamless)
Four variants of one floor, so neighbours differ. The game picks among them and mirrors some.

> Seamless tileable texture, seen straight down with no perspective: old narrow walnut floorboards, each board about one eighth of the image wide, running left to right with staggered end joints. Soaked dark with water, a thin film of standing water catching faint glossy highlights, swollen grain, darker damp seams, a few nail heads. Even lighting with no strong light source, so it tiles. Low contrast and dark overall (mostly deep brown, cool blue sheen). Variant {1–4}: {1: plain; 2: one board slightly lifted and warped; 3: a dark water stain across two boards; 4: a few scattered wet leaves of paper pulp in the seams}.

### puddle-1 … puddle-4: standing water
> Top-down decal of a shallow irregular puddle on a wooden floor, organic outline with three or four lobes, longer left to right, soft feathered edge. Dark, clear water that shows the boards underneath, a faint cool reflection of moonlight, small ripples. No hard rim. Transparent background, the edge fading to fully transparent. Variant {1–4} with a different shape each time.

The game adds lamp and moon reflections over these at runtime, so leave out bright highlights.

---

## Carpet runner

### runner: the crimson runner (opaque, tiles along its length)
The route's carpet is drawn as one continuous runner. This strip is laid along each straight run and cut on the diagonal at the turns.

> Seamless strip of a long library runner carpet seen straight down, running left to right, tileable at the left and right ends. Deep crimson wool with a worn gold-embroidered border along both long edges and a small repeating damask pattern in the middle. Damp and darkened, matted pile, faint pale water tide marks, slightly frayed edges. Even lighting. The strip fills the image top to bottom (the border sits on the top and bottom edges).

The game draws the gold edge line itself, and dyes the runner for the Bindery carpet colours. Keep the runner's hue a clean crimson so the dye works.

---

## Walls and architecture

### wall-back: the back wall (opaque, tiles left to right)
> Seamless horizontal strip of the back wall of a gothic library, seen front-on and slightly from above, tileable left and right. Upper two thirds: dark grey-blue cut stone blocks with mortar. Lower third: dark walnut wainscot panelling with a polished brass rail on top. A pale water tide line across the panelling, darker and damp below it, with green verdigris streaks. No windows or doors (those are separate pieces). Dim, lit softly from the left.

### window: an arched window with moonlight
> Tall narrow gothic arched window set in a stone wall, seen front-on. Leaded panes with a cross mullion, glowing cold pale blue moonlight, a stone sill with a few drips of water. Transparent background around the window frame.

### alcove: a recessed bookshelf in the wall
> A shallow arched alcove recessed into a stone wall, seen front-on, holding two shelves of old leather books standing and leaning, a few fallen over. The lower shelf is water-stained and swollen. Walnut shelf boards with brass trim. Transparent background around the alcove's stone surround.

### pillar: a corner pillar
> A heavy square stone pillar with a carved capital and a brass band, seen in 3/4 view from above, water stains climbing its base. Dark and moody. Transparent background.

### wall-side: the side walls' tops (opaque, tiles up and down)
> Seamless vertical strip, seen straight down: the top of a thick stone wall, dark worn capstones with mortar joints, a thin polished brass edge on the right side. Tileable top and bottom. Dark and low contrast.

### entry-arch: the doorway the fruit come through
> Seen straight down: a dark open doorway through a thick stone wall, stone jambs at the top and bottom of the image, blackness beyond fading toward the right, water seeping out across the threshold. Transparent background.

### ledge-front: the low front ledge (opaque, tiles left to right)
> Seamless horizontal strip: the front edge of a raised walnut floor, a dark moulded skirting with a thin brass edge, seen front-on, tileable left and right. Wet and dark.

---

## The centrepiece

### pump: the failing drainage pump (3 × 2 tiles, stands against the back wall)
> An antique Victorian brass drainage pump standing against a library wall, in 3/4 view from above, three tiles wide. A riveted brass boiler drum in the middle with a pressure gauge, on the left a bare iron axle mount with no wheel on it, copper pipes rising into the wall, a burst pipe joint on the right spraying water. Verdigris patches, water pooling on its iron base plate, a faint wisp of steam. It is clearly struggling: dented, patched with rags and twine. Soft even light, brass catching it warmly. Transparent background.

**Leave the flywheel out:** it is a separate painting (`pump-flywheel`), so the game can turn it. Put the axle hub about 16% of the image width from the left edge and about 66% of the height from the top. Leave clear space round the hub, about a quarter of the image width across, for the wheel.

The game also adds the spray at the burst joint (right third, upper half) and the steam above the boiler. Keep those parts where the prompt puts them.

### pump-flywheel: the pump's flywheel (turns in the game)
> A single heavy cast-iron flywheel with six curved spokes and a brass hub, seen straight-on and perfectly circular. Rust and verdigris, a little water dripping from the rim. The centre of the hub is exactly the centre of the image. Even lighting with no cast shadow, so it still looks right when turned. Transparent background.

---

## Props on the blocked tiles

Each sits on a tile the player can't build on. It must plainly fill its tile, read as furniture, and stay lower in contrast than the towers.

### bookcase-soaked
> A short walnut library bookcase in 3/4 view from above, crammed with old books, the lower books swollen and water-stained, a pale tide line across the case, a few books fallen and lying on top. Brass corner trim. Transparent background.

### bookcase-collapsed (2 × 1 tiles)
> A tall walnut bookcase that has toppled onto its back on a wet floor, seen in 3/4 view from above, books spilled out across the floor beside it, some open and soaking, a puddle around it. Two tiles wide. Transparent background.

### desk-returns
> A small library returns desk in 3/4 view from above, dark walnut with brass fittings, a green banker's lamp glowing warm, a stack of returned books, a brass bell, a water-stained ledger. Transparent background.

### bucket
> A battered tin bucket in 3/4 view from above, half full of water catching drips, a few water drops around it on the floor. Transparent background.

### crate
> A wooden shipping crate of returned books in 3/4 view from above, the lid askew, the wood dark and swollen with water, brass corner straps. Transparent background.

### candles
> A pile of old books stacked on the floor with three dripping candles burning on top, warm glowing light, wax running down the spines, in 3/4 view from above. Transparent background.

### chair-broken
> A broken antique library chair lying on its side in 3/4 view from above, one leg snapped off, its crimson velvet seat soaked dark, walnut frame with brass studs. Transparent background.

### books-soaked-1, books-soaked-2, books-soaked-3
For blocked tiles in any other layout of the room.

> A messy pile of waterlogged old books in 3/4 view from above, swollen covers, pages rippled, a small puddle around the base. Variant {1–3} with different heights and colours (crimson, bottle green, navy leather).

---

## Floor scatter (flat decals)

These lie flat on the floor, on open tiles, so they must not read as obstacles: small, low contrast, seen straight down, with no cast shadow.

### book-floating-1, book-floating-2, book-floating-3
> Top-down view of a single old leather book lying flat and soaked on a wet floor, slightly open, cover warped. Variant {1: crimson closed; 2: green, fanned open; 3: navy, face down}. No shadow, transparent background.

### pages
> Top-down view of a single loose, soaked, crumpled book page, pale parchment, ink running. No shadow, transparent background.

### grate
> Top-down view of a small rectangular cast-iron floor drain grate set into wooden floorboards, rusty bars, a little water around it. No shadow, transparent background.
