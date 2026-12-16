# The Overflow: painted room art

The Overflow is drawn as a room in layers (`src/game/drawRoom.ts`, `src/game/roomOverflow.ts`): floor, carpet runner, walls, props, light. Each piece below has a **slot**. Until its painting arrives, the slot draws a code stand-in, so pieces can arrive one at a time.

Every prompt below is **complete on its own**: paste one block into ChatGPT image generation and it carries the style, the room, the camera, the lighting rule, the canvas and the subject. Make one image per chat message.

## How to make and wire in a painting

1. **Attach style references** to the chat if you can: `public/sprites/cannon-base.webp`, `cannon-barrel.webp`, `prop-pipe.webp` and `prop-gauge.webp`. The prompts say "attached for reference" but read fine without them.
2. **Paste the prompt.** ChatGPT makes only three shapes: 1024 × 1024, 1536 × 1024 (landscape) and 1024 × 1536 (portrait). Each prompt asks for one of them and says where to put the subject, so the image can be cropped to the slot's exact shape.
3. **Crop and resize** to the "Final file" size in the table (or larger at the same proportions). The "Crop" column says what to cut from the generated image.
4. **Tiling pieces** (`floor-*`, `runner`, `wall-back`, `wall-side`, `ledge-front`) must join with no visible seam. Check by offsetting the image by half its size (Photopea or GIMP: *Filter / Other / Offset* or *Layer / Transform / Offset*); paint out the seam if one shows.
5. **Save** it as webp: `public/sprites/overflow/<slot>.webp` in this worktree (`D:\Users\AI melongeddon\game-overflow-art\public\sprites\overflow\`; make the `overflow` folder the first time).
6. **Switch it on:** add `"<slot>"` to `DELIVERED` at the top of `src/game/roomOverflow.ts`. Slots not listed there are never requested and keep drawing their stand-in.

## The shared lines (already written into every prompt below)

- **Style** (the house line from `PROMPTS.md`, so the room matches the towers): *Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark.*
- **Match:** *Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture.*
- **Room:** *Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.*
- **Camera**, one of three:
  - *3/4:* the same angle as the cannons, about 45° above the object looking slightly down, lit from the upper left. Props and the pump.
  - *Straight down:* seen from directly overhead, flat, no perspective. Floor, runner, puddles, decals, wall tops.
  - *Front-on:* the wall face seen square-on from slightly above, no vanishing perspective. Back-wall pieces.
- **Light:** soft, even light from the upper left. No strong pools of light, glows, light rays or dramatic cast shadows, and no shadow on the ground: the game adds the lantern pools, the moonlight, contact shadows and the vignette itself. "Warm candlelight" in the style line means warm colour, not a light source. Exceptions are things that are lights themselves: the window glass, the candle flames and the desk lamp's shade, and even those without a pool of light around them.
- **Contrast:** props and walls stay darker, duller and lower in contrast than the towers. Towers and fruit must stay the brightest things on the board.

**Never paint into any piece:** the carpet route, its entry or exit; towers or fruit; anything that reads as an obstacle on an open floor tile. Floor pieces and decals must look flat, so no one mistakes them for a blocked tile.

## Sizes and where each piece lands

One board tile is 48 px (`CELL`). The board is 16 × 10 tiles; the walls sit outside it in a frame of 18 px left and right, 50 px at the top and 14 px at the bottom. Phones draw the board at up to 3× scale, so every file is at least 4× its board size (most are 8× or more). Pieces are fitted inside their box keeping their proportions, so a file of the wrong shape comes out smaller than the box.

| Slot | Final file (px) | Generate | Crop | Background | Camera | Drawn on the board |
|---|---|---|---|---|---|---|
| floor-1 … floor-4 | 768 × 768 | 1024 × 1024 | whole image | opaque, seamless | straight down | 96 × 96 px (2 × 2 tiles), some mirrored left–right |
| puddle-1 … puddle-4 | 1024 × 512 | 1536 × 1024 | middle 1536 × 768 | transparent | straight down | 1.5 to 4 tiles wide, about half as tall; puddle-2 and puddle-4 turned 180° |
| runner | 1536 × 384 | 1536 × 1024 | the band, 1536 × 384 | opaque, tiles along its length | straight down | 1 tile wide, repeats every 4 tiles, turned to follow the route |
| wall-back | 2048 × 256 | 1536 × 1024 | the band, 1536 × 192 | opaque, tiles left–right | front-on | 50 px tall, repeats every 400 px across the back wall |
| wall-side | 128 × 1024 | 1024 × 1536 | the band, 192 × 1536 | opaque, tiles up–down | straight down | 18 px wide, repeats every 3 tiles down both side walls |
| ledge-front | 1024 × 64 | 1536 × 1024 | the band, 1536 × 96 | opaque, tiles left–right | front-on | 14 px tall, repeats every 224 px |
| window | 608 × 640 | 1024 × 1024 | centre 972 × 1024 | transparent | front-on | 38 × 40 px, twice on the back wall |
| alcove | 1120 × 672 | 1536 × 1024 | centre 1536 × 922 | transparent | front-on | 70 × 42 px, twice on the back wall |
| pillar | 480 × 1024 | 1024 × 1536 | centre 720 × 1536 | transparent | 3/4 | 30 × 64 px, at the two back corners |
| entry-arch | 256 × 768 | 1024 × 1536 | centre 512 × 1536 | transparent | straight down | 24 × 72 px, in the left wall at row 2 |
| pump | 1536 × 1024 | 1536 × 1024 | whole image | transparent | 3/4 | 144 × 96 px (3 × 2 tiles) over tiles (8..10, 0) |
| pump-flywheel | 512 × 512 | 1024 × 1024 | whole image | transparent | face-on | 38 px across, turned by the game |
| bookcase-soaked | 768 × 896 | 1024 × 1024 | centre 878 × 1024 | transparent | 3/4 | 48 × 56 px (1 tile, stands taller) |
| bookcase-collapsed | 1104 × 576 | 1536 × 1024 | centre 1536 × 801 | transparent | 3/4 | 92 × 48 px (2 × 1 tiles) |
| desk-returns | 648 × 600 | 1024 × 1024 | centre 1024 × 948 | transparent | 3/4 | 54 × 50 px (1 tile, a little over) |
| bucket | 384 × 384 | 1024 × 1024 | whole image | transparent | 3/4 | 34 × 34 px (0.7 tile) |
| crate | 448 × 448 | 1024 × 1024 | whole image | transparent | 3/4 | 43 × 43 px (0.9 tile) |
| candles | 576 × 600 | 1024 × 1024 | centre 983 × 1024 | transparent | 3/4 | 48 × 50 px (1 tile) |
| chair-broken | 512 × 512 | 1024 × 1024 | whole image | transparent | 3/4 | 48 × 48 px (1 tile) |
| books-soaked-1 … 3 | 512 × 512 | 1024 × 1024 | whole image | transparent | 3/4 | 48 × 48 px (1 tile) |
| book-floating-1 … 3 | 256 × 256 | 1024 × 1024 | whole image | transparent | straight down | 16–18 px (about 0.35 tile), turned, 85% opacity |
| pages | 256 × 256 | 1024 × 1024 | whole image | transparent | straight down | 12 px (0.25 tile), turned |
| grate | 448 × 320 | 1536 × 1024 | centre 1434 × 1024 | transparent | straight down | 28 × 20 px (0.6 tile) |

33 files in all.

## Order: five batches

Make the art in five batches and check each batch in the game before starting the next, so a wrong angle, scale or style is caught before it spreads. Each batch ends with a **check in game** list.

1. **Architecture:** `pump` and `pump-flywheel` first (they set the standard), then `wall-back`, `wall-side`, `window`, `alcove`, `pillar`, `entry-arch`, `ledge-front`.
2. **Surfaces:** `floor-1..4`, `runner`, `puddle-1..4`.
3. **Furniture:** `bookcase-soaked`, `bookcase-collapsed`, `desk-returns`, `chair-broken`.
4. **Small props:** `bucket`, `crate`, `candles`, `books-soaked-1..3`.
5. **Decals:** `book-floating-1..3`, `pages`, `grate`.

---

# Batch 1: Architecture

## pump: the failing drainage pump (3 × 2 tiles, against the back wall)

It is drawn 144 × 96 px over the three back tiles (8..10, 0). The top 45% of the image stands in front of the back wall; the lower 55% stands on the floor tiles. The game turns a separate flywheel over it, adds the spray at the burst joint and the steam at the valve, and draws a contact shadow under the base at about 91% down.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: 3/4 top-down view, about 45° above the object and looking slightly down, the same angle as a tabletop cannon seen from above, lit from the upper left.
> Lighting: soft, even light from the upper left. No strong pools of light, glows, light rays or dramatic cast shadows, and no shadow on the ground (the game adds its own light and shadows). Warm brass colour, not a light source.
> Canvas: landscape 1536 × 1024, transparent background. The object fills the whole width.
> Subject: an antique Victorian brass drainage pump that stands against a stone library wall and is failing. A riveted brass boiler drum stands in the middle, with a round pressure gauge on its front and a small steam valve on its top at the centre of the image, about 17% down from the top edge. Two copper pipes rise from the boiler straight up to the top edge of the image, into the wall. On the left, a bare iron axle mount with NO wheel on it: its hub sits exactly 16% of the image width from the left edge and 66% of the height from the top; keep a clear round space about 26% of the image width across around that hub, because a separate flywheel is laid over it there. On the right, an outlet pipe with a burst, cracked joint at about 85% across and 63% down, wet and dripping but with no spray painted in (the game adds the spray). Everything stands on a heavy dark iron base plate whose bottom edge sits about 90% down the image, with a little water pooled on the plate. Verdigris patches, dents, a rag and twine patch on one seam, a struggling, makeshift look. Keep it darker and lower in contrast than a hero object; brass catches the light warmly but softly. No steam, no spray, no floor painted around the base plate.

## pump-flywheel: the pump's flywheel (turns in the game)

Laid over the pump's axle hub (16% across, 66% down the pump painting) at 38 px across, and turned continuously, so it must look right at any angle.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen perfectly face-on, so the wheel is an exact circle, not an ellipse.
> Lighting: completely even, with no highlight on one side and no cast shadow, so it still looks right when the game rotates it.
> Canvas: square 1024 × 1024, transparent background. The wheel's rim almost touches the edges (a margin of about 3%), and the centre of the hub is exactly the centre of the image.
> Subject: a single heavy cast-iron flywheel with six curved spokes, evenly spaced, and a round brass hub with a bolt in the middle. Thick dark iron rim with rust and verdigris, a few drips of water on the rim. Bold dark outline, dark and low in contrast. Nothing else in the image.

## wall-back: the back wall (opaque, tiles left to right)

Repeats every 400 px along the 50 px back wall. The game draws the windows, alcoves, lanterns, pilasters and a copper pipe over it (the pipe runs across about 82% down), so the strip itself is plain wall.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: the wall seen front-on, square to the viewer, from slightly above, with no vanishing perspective.
> Lighting: soft, even light from the upper left, dim. No light pools, glows or rays; no windows or lamps.
> Canvas: landscape 1536 × 1024. Paint the wall as one long horizontal band running edge to edge across the full width, 192 px tall (about one fifth of the image), centred vertically, with plain flat black above and below it (that is cropped off). The band's left and right ends must join seamlessly when repeated.
> Subject: a seamless strip of the back wall of a gothic library. The upper 60% of the band: dark grey-blue cut stone blocks with mortar, in staggered courses. At 60% down, a polished brass rail along the full length. The lower 40%: dark walnut wainscot panelling, eight equal panels across the width, each framed by a moulding. A pale water tide line across the panelling, darker and damp below it, with a few green verdigris streaks. No windows, doors, pipes or lamps. Dark and low in contrast.

## wall-side: the side walls' tops (opaque, tiles up and down)

The tops of the left and right walls, 18 px wide, the same strip on both sides (not mirrored). The game draws the brass edge on the room side itself.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, with no perspective.
> Lighting: soft and even, with no light source and no shadows.
> Canvas: portrait 1024 × 1536. Paint the wall top as one vertical band running from the top edge to the bottom edge, 192 px wide, centred horizontally, with plain flat black on both sides (that is cropped off). The band's top and bottom ends must join seamlessly when repeated.
> Subject: the top of a thick stone wall seen from above: a column of dark worn capstones, about six stones from top to bottom, with mortar joints between them, damp and a little mossy. The same on its left and right sides, with no brass edge and no trim (the game adds the edge line). Dark and low in contrast.

## window: an arched window with moonlight

Drawn twice on the back wall, 38 × 40 px each, from near the top of the wall down to the pipe.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen front-on, square to the viewer.
> Lighting: the glass glows a cold pale blue with moonlight; the stone around it is lit softly and evenly. No light rays, no glow spilling outside the frame (the game draws the moonbeams).
> Canvas: square 1024 × 1024, transparent background. The window fills the full height and about 95% of the width, centred.
> Subject: a broad gothic arched window set in a dark stone surround: two tall pointed lancet lights side by side under one pointed arch, a central stone mullion and one horizontal transom about halfway up, leaded diamond panes glowing pale moon-blue, darker at the bottom. A stone sill along the bottom with a few drips of water. Transparent outside the stone surround.

## alcove: a recessed bookshelf in the wall

Drawn twice on the back wall, 70 × 42 px each, nearly the wall's full height.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen front-on, square to the viewer.
> Lighting: soft, even light from the upper left; the inside of the alcove is in gentle shade. No glows or light pools.
> Canvas: landscape 1536 × 1024, transparent background. The alcove is wide and low, about five units wide to three tall, filling the full width and about 90% of the height, centred.
> Subject: a wide, shallow, round-arched alcove recessed into a dark stone wall, with a carved stone surround. Inside, two walnut shelves with brass edge trim holding old leather books in crimson, bottle green and navy, standing and leaning, a few fallen over. The lower shelf is water-stained, its books swollen, with a pale tide line. Dark and low in contrast. Transparent outside the stone surround.

## pillar: a corner pillar

Drawn at the two back corners, 30 × 64 px, standing over the end of each side wall and rising to the top of the back wall.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: 3/4 top-down view, about 45° above and looking slightly down, the same angle as the game's cannons, lit from the upper left.
> Lighting: soft, even light from the upper left. No glows, no cast shadow on the ground.
> Canvas: portrait 1024 × 1536, transparent background. The pillar is tall and slim, about half as wide as it is tall, filling the full height, centred.
> Subject: a heavy square stone pillar with a carved capital at the top, a stepped base at the bottom and one polished brass band around its middle. Dark stone, water stains and a little moss climbing from the base, a pale tide line. Dark and low in contrast. Nothing else in the image.

## entry-arch: the doorway the fruit come through

Drawn in the left wall at row 2, 24 × 72 px, seen from above. The room is to the right; the opening is the middle 80% of the height, between stone jambs at the top and bottom.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, with no perspective.
> Lighting: soft and even, no light source, no cast shadows.
> Canvas: portrait 1024 × 1536, transparent background. The subject is a tall narrow strip, three times as tall as it is wide, filling the full height, centred, about 512 px wide.
> Subject: a doorway through a thick stone wall, seen from above. At the very top and the very bottom of the strip, each about a tenth of its height, a square stone jamb (the ends of the wall). Between them, the open doorway: a stone threshold, near-black darkness at the left edge (the corridor outside) fading toward the right edge, where the room begins, and a thin film of water seeping out across the threshold toward the right. Transparent around it.

## ledge-front: the low front ledge (opaque, tiles left to right)

The front edge of the room, 14 px tall, across the full width.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen front-on, square to the viewer, with no vanishing perspective.
> Lighting: soft and even, dim, no light source.
> Canvas: landscape 1536 × 1024. Paint the ledge as one long thin horizontal band running edge to edge across the full width, 96 px tall, centred vertically, with plain flat black above and below it (that is cropped off). The band's left and right ends must join seamlessly when repeated.
> Subject: the front edge of a raised walnut floor: a thin polished brass edge along the very top of the band, then a dark moulded walnut skirting board below it, wet and dark, a few water drips. Simple and even along its length, with no joints or features that would show a repeat. Dark and low in contrast.

## Check in game: batch 1

- [ ] **Pump angle:** it reads at the same 3/4 angle as the cannons placed beside it.
- [ ] **Pump fit:** its feet sit on row 0 and the contact shadow lines up under the base plate; the pipes reach up into the wall, not past the top.
- [ ] **Flywheel:** it sits on the bare axle mount, centred on the hub, and turns without wobbling or showing a lit side. Check with reduced motion too (it stands still).
- [ ] **Spray and steam:** the game's spray comes out of the painted burst joint, and its steam rises from the valve.
- [ ] **Contrast:** the pump is dimmer than any tower in front of it.
- [ ] **No baked light:** the lantern pools either side of the pump come from the game, not the painting.
- [ ] **Edges tile:** no seam every 400 px along the back wall, every 3 tiles down the side walls or every 224 px along the ledge.
- [ ] **Windows and alcoves:** they fill their places in the wall without being squashed; the moonbeams start at the windows.
- [ ] **Doorway:** the runner enters through it, dark outside on the left.

---

# Batch 2: Surfaces

## floor-1 … floor-4: wet floorboards (opaque, seamless)

Each covers 2 × 2 tiles; the game picks among the four for each block and mirrors some left to right. So **all four must share the same edges**: four boards from top to bottom, each exactly a quarter of the image tall (half a tile on the board), with the joints between boards at exactly 0%, 25%, 50% and 75% of the height in every variant, and no end joints within 5% of the left or right edge. Puddles, lamp reflections and moonlight are added by the game.

### floor-1

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, orthographic, with no perspective.
> Lighting: completely even, with no light source, no bright reflections, no light pools and no shadows, so the texture tiles.
> Canvas: square 1024 × 1024, opaque, filled edge to edge. Seamless: the left edge must join the right edge and the top edge the bottom edge.
> Subject: a seamless tileable texture of old walnut floorboards running left to right. Exactly four boards from top to bottom, each exactly one quarter of the image tall, with straight dark seams between them at 0%, 25%, 50% and 75% of the height. Each board runs the full width, with at most one end joint per board and none near the left or right edge. Soaked dark with water: swollen grain, darker damp seams, a faint cool blue sheen, a few nail heads. Variant: plain, the boards even and undamaged. Low contrast and dark overall, mostly deep brown. No puddles, no objects.

### floor-2

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, orthographic, with no perspective.
> Lighting: completely even, with no light source, no bright reflections, no light pools and no shadows, so the texture tiles.
> Canvas: square 1024 × 1024, opaque, filled edge to edge. Seamless: the left edge must join the right edge and the top edge the bottom edge.
> Subject: a seamless tileable texture of old walnut floorboards running left to right. Exactly four boards from top to bottom, each exactly one quarter of the image tall, with straight dark seams between them at 0%, 25%, 50% and 75% of the height. Each board runs the full width, with at most one end joint per board and none near the left or right edge. Soaked dark with water: swollen grain, darker damp seams, a faint cool blue sheen, a few nail heads. Variant: the second board from the top is slightly warped and cupped from the water, its middle a little lifted, shown only by subtle shading along its length (it must still read as flat floor). Low contrast and dark overall, mostly deep brown. No puddles, no objects.

### floor-3

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, orthographic, with no perspective.
> Lighting: completely even, with no light source, no bright reflections, no light pools and no shadows, so the texture tiles.
> Canvas: square 1024 × 1024, opaque, filled edge to edge. Seamless: the left edge must join the right edge and the top edge the bottom edge.
> Subject: a seamless tileable texture of old walnut floorboards running left to right. Exactly four boards from top to bottom, each exactly one quarter of the image tall, with straight dark seams between them at 0%, 25%, 50% and 75% of the height. Each board runs the full width, with at most one end joint per board and none near the left or right edge. Soaked dark with water: swollen grain, darker damp seams, a faint cool blue sheen, a few nail heads. Variant: a soft dark water stain spreads across the middle two boards, its edge a faint pale tide mark, kept well inside the image so it doesn't touch any edge. Low contrast and dark overall, mostly deep brown. No puddles, no objects.

### floor-4

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, orthographic, with no perspective.
> Lighting: completely even, with no light source, no bright reflections, no light pools and no shadows, so the texture tiles.
> Canvas: square 1024 × 1024, opaque, filled edge to edge. Seamless: the left edge must join the right edge and the top edge the bottom edge.
> Subject: a seamless tileable texture of old walnut floorboards running left to right. Exactly four boards from top to bottom, each exactly one quarter of the image tall, with straight dark seams between them at 0%, 25%, 50% and 75% of the height. Each board runs the full width, with at most one end joint per board and none near the left or right edge. Soaked dark with water: swollen grain, darker damp seams, a faint cool blue sheen, a few nail heads. Variant: a few small grey shreds of soaked paper pulp caught in the seams between the boards, flat and faint, none touching an edge. Low contrast and dark overall, mostly deep brown. No puddles, no objects.

## runner: the crimson runner (opaque, tiles along its length)

One continuous runner along the route, one tile wide, repeating every 4 tiles and turned to follow each straight run, so it is seen both ways round. The game draws the gold edge lines over the outer 6 px of each side (1.5 px and 5.5 px in from the edge) and dyes the runner blue, green or black for the Bindery carpet colours, so keep the crimson clean and the border dark.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, orthographic, with no perspective.
> Lighting: completely even, with no light source, no highlights and no shadows.
> Canvas: landscape 1536 × 1024. Paint the carpet as one long horizontal band running edge to edge across the full width, 384 px tall (three eighths of the image), centred vertically, with plain flat black above and below it (that is cropped off). The band's left and right ends must join seamlessly when repeated.
> Subject: a seamless strip of a long library runner carpet, running left to right. Deep clean crimson wool. Along both long edges, a plain dark crimson border band about one eighth of the strip's height, with no bright gold line at the very edge; just inside each border, a narrow worn gold-embroidered vine. A small repeating damask pattern in the middle that looks the same either way up, so the strip is symmetric top to bottom. Damp and darkened: matted pile, two or three faint pale water tide marks, slightly frayed edges. Dark and low in contrast.

## puddle-1 … puddle-4: standing water

Laid over the floor at eight places, 1.5 to 4 tiles wide and about half as tall; puddle-2 and puddle-4 are always turned 180°. Paint only the water, translucent, so the game's floorboards show through, and leave out bright highlights: the game adds the lamp and moon reflections over them.

### puddle-1

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, with no perspective.
> Lighting: even and non-directional, with no bright highlights, no reflections of lights and no shadows (the game adds the reflections).
> Canvas: landscape 1536 × 1024, transparent background. The puddle sits in the middle, twice as wide as it is tall, filling the full width and the middle three quarters of the height.
> Subject: a top-down decal of a shallow puddle of dark standing water, organic outline made of three rounded lobes, longer left to right. Only the water, with no floorboards painted under or around it: dark translucent blue-black water, about 70% opaque in the middle, the edge feathering softly to fully transparent with no hard rim. A faint cool sheen and a few small ripple rings. Variant: a medium puddle with two big lobes and one small lobe at the right end.

### puddle-2

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, with no perspective.
> Lighting: even and non-directional, with no bright highlights, no reflections of lights and no shadows (the game adds the reflections).
> Canvas: landscape 1536 × 1024, transparent background. The puddle sits in the middle, twice as wide as it is tall, filling the full width and the middle three quarters of the height.
> Subject: a top-down decal of a shallow puddle of dark standing water, organic outline, longer left to right. Only the water, with no floorboards painted under or around it: dark translucent blue-black water, about 70% opaque in the middle, the edge feathering softly to fully transparent with no hard rim. A faint cool sheen and a few small ripple rings. Variant: a long, low puddle of four lobes in a slightly curved line, narrower than the others.

### puddle-3

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, with no perspective.
> Lighting: even and non-directional, with no bright highlights, no reflections of lights and no shadows (the game adds the reflections).
> Canvas: landscape 1536 × 1024, transparent background. The puddle sits in the middle, twice as wide as it is tall, filling the full width and the middle three quarters of the height.
> Subject: a top-down decal of a shallow puddle of dark standing water, organic outline, longer left to right. Only the water, with no floorboards painted under or around it: dark translucent blue-black water, about 70% opaque in the middle, the edge feathering softly to fully transparent with no hard rim. A faint cool sheen and a few small ripple rings. Variant: a compact, rounder puddle, one big lobe with two small ones off its sides and a couple of separate small droplet splashes beside it.

### puddle-4

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, with no perspective.
> Lighting: even and non-directional, with no bright highlights, no reflections of lights and no shadows (the game adds the reflections).
> Canvas: landscape 1536 × 1024, transparent background. The puddle sits in the middle, twice as wide as it is tall, filling the full width and the middle three quarters of the height.
> Subject: a top-down decal of a shallow puddle of dark standing water, organic outline, longer left to right. Only the water, with no floorboards painted under or around it: dark translucent blue-black water, about 70% opaque in the middle, the edge feathering softly to fully transparent with no hard rim. A faint cool sheen and a few small ripple rings. Variant: the biggest puddle, a broad pool of three overlapping lobes with a thin trickle running off one end.

## Check in game: batch 2

- [ ] **Scale per tile:** each floorboard is half a tile wide, and board seams line up with the tile grid.
- [ ] **Edges tile:** no seam between the 2 × 2 floor blocks, including where one is mirrored; no seam every 4 tiles along the runner.
- [ ] **Flat:** no floor variant reads as a raised or blocked tile.
- [ ] **Runner:** the game's gold edge lines sit on the painted dark border, not over a second painted gold line; the turns look right both ways round; try each Bindery carpet colour.
- [ ] **Puddles:** the floorboards show through them; the game's lamp and moon reflections sit inside the water; the turned ones (puddle-2, puddle-4) look no differently lit.
- [ ] **Contrast:** towers and fruit on the runner stay the brightest things on the board.
- [ ] **No baked light:** no reflections or bright spots painted into the floor, runner or water.

---

# Batch 3: Furniture

Each prop stands on a tile the player can't build on. It must plainly fill its tile, read as furniture, and stay lower in contrast than the towers. The game draws a dark footprint and a contact shadow under each, so paint no shadow on the ground.

## bookcase-soaked

Used twice, at tiles (1,1) and (2,1), 48 × 56 px each: one tile, standing a little taller.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: 3/4 top-down view, about 45° above the object and looking slightly down, the same angle as the game's cannons, lit from the upper left.
> Lighting: soft, even light from the upper left. No strong pools of light, glows or dramatic shadows, and no shadow on the ground (the game adds it).
> Canvas: square 1024 × 1024, transparent background. The object is a little taller than it is wide (six wide to seven tall), filling the full height and centred.
> Subject: a short, sturdy walnut library bookcase with brass corner trim, three shelves crammed with old leather books in crimson, green and navy. The lower books are swollen and water-stained, a pale tide line runs across the case, and a few books lie fallen on its top. Background furniture: darker, duller and lower in contrast than a hero object. Nothing else in the image.

## bookcase-collapsed (2 × 1 tiles)

At tiles (1,8) and (2,8), 92 × 48 px.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: 3/4 top-down view, about 45° above the object and looking slightly down, the same angle as the game's cannons, lit from the upper left.
> Lighting: soft, even light from the upper left. No strong pools of light, glows or dramatic shadows, and no shadow on the ground (the game adds it).
> Canvas: landscape 1536 × 1024, transparent background. The object is about twice as wide as it is tall, filling the full width and centred.
> Subject: a tall walnut bookcase with brass trim that has toppled over and lies on its back, its length running left to right. Books have spilled out beside and in front of it, some open and soaking, all kept close to the case so the whole thing stays a compact two-tile shape. A little dark water pooled around it. Background furniture: darker, duller and lower in contrast than a hero object. Nothing else in the image.

## desk-returns

At tile (13,1), 54 × 50 px. The game puts the warm pool of lamplight around it.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: 3/4 top-down view, about 45° above the object and looking slightly down, the same angle as the game's cannons, lit from the upper left.
> Lighting: soft, even light from the upper left. The lamp's green glass shade glows softly, but casts no pool of light on the desk or floor (the game adds it). No shadow on the ground.
> Canvas: square 1024 × 1024, transparent background. The object is a little wider than it is tall, filling the full width and centred.
> Subject: a small library returns desk of dark walnut with brass fittings, on short legs. On top: a green-shaded banker's lamp, a stack of returned books, a small brass bell and an open water-stained ledger with no readable text. Water stains on its front panel and legs. Background furniture: darker, duller and lower in contrast than a hero object. Nothing else in the image.

## chair-broken

At tile (4,8), 48 × 48 px.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: 3/4 top-down view, about 45° above the object and looking slightly down, the same angle as the game's cannons, lit from the upper left.
> Lighting: soft, even light from the upper left. No strong pools of light, glows or dramatic shadows, and no shadow on the ground (the game adds it).
> Canvas: square 1024 × 1024, transparent background. The object fills about 90% of the frame, centred.
> Subject: a broken antique library armchair lying on its side, one leg snapped off and lying beside it. Walnut frame with brass studs, its crimson velvet seat and back soaked dark with water. Background furniture: darker, duller and lower in contrast than a hero object. Nothing else in the image.

## Check in game: batch 3

- [ ] **Angle:** each prop reads at the same 3/4 angle as the cannons.
- [ ] **Scale per tile:** each fills its tile (the collapsed bookcase both of its tiles) and sits on the game's dark footprint; the soaked bookcases rise a little above their tiles without covering row 0's pump.
- [ ] **Contrast:** a tower on the next tile is clearly brighter.
- [ ] **No baked light or shadow:** no painted shadow doubling the game's contact shadow; the desk's light pool is the game's.
- [ ] **Readable:** at phone size each still reads as furniture on a blocked tile.

---

# Batch 4: Small props

## bucket

At tile (3,1), 34 × 34 px (0.7 tile), under a drip from the wall pipe; the game draws the falling drops and the rings in the water.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: 3/4 top-down view, about 45° above the object and looking slightly down, the same angle as the game's cannons, lit from the upper left.
> Lighting: soft, even light from the upper left. No strong pools of light, glows or dramatic shadows, and no shadow on the ground (the game adds it).
> Canvas: square 1024 × 1024, transparent background. The object fills about 90% of the frame, centred.
> Subject: a battered, dented tin bucket with a wire handle, half full of dark still water, a few water drops on the floor right beside it. Background prop: darker, duller and lower in contrast than a hero object. Nothing else in the image.

## crate

At tile (14,1), 43 × 43 px (0.9 tile).

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: 3/4 top-down view, about 45° above the object and looking slightly down, the same angle as the game's cannons, lit from the upper left.
> Lighting: soft, even light from the upper left. No strong pools of light, glows or dramatic shadows, and no shadow on the ground (the game adds it).
> Canvas: square 1024 × 1024, transparent background. The object fills about 90% of the frame, centred.
> Subject: a wooden shipping crate of returned library books, its lid askew showing book spines inside, the planks dark and swollen with water, brass corner straps and rivets. No lettering. Background prop: darker, duller and lower in contrast than a hero object. Nothing else in the image.

## candles

At tile (3,8), 48 × 50 px. The game adds the warm flickering light around it.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: 3/4 top-down view, about 45° above the object and looking slightly down, the same angle as the game's cannons, lit from the upper left.
> Lighting: soft, even light from the upper left. The three small candle flames are bright, but they cast no glow or pool of light on the books or floor (the game adds it). No shadow on the ground.
> Canvas: square 1024 × 1024, transparent background. The object is about as wide as it is tall, filling the full height and centred.
> Subject: a pile of old leather books stacked on the floor, crimson, green and navy, the bottom ones damp and swollen, with three dripping cream candles of different heights burning on top, wax running down the spines. Background prop: darker, duller and lower in contrast than a hero object apart from the small flames. Nothing else in the image.

## books-soaked-1 … books-soaked-3

For blocked tiles in any other layout of the room, 48 × 48 px each; the game picks one by position.

### books-soaked-1

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: 3/4 top-down view, about 45° above the object and looking slightly down, the same angle as the game's cannons, lit from the upper left.
> Lighting: soft, even light from the upper left. No strong pools of light, glows or dramatic shadows, and no shadow on the ground (the game adds it).
> Canvas: square 1024 × 1024, transparent background. The object fills about 90% of the frame, centred.
> Subject: a messy pile of waterlogged old books, swollen covers, rippled pages, a small dark puddle at the base. Variant: a low, wide pile of four or five books, mostly crimson leather with gold-tooled spines. Background prop: darker, duller and lower in contrast than a hero object. Nothing else in the image.

### books-soaked-2

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: 3/4 top-down view, about 45° above the object and looking slightly down, the same angle as the game's cannons, lit from the upper left.
> Lighting: soft, even light from the upper left. No strong pools of light, glows or dramatic shadows, and no shadow on the ground (the game adds it).
> Canvas: square 1024 × 1024, transparent background. The object fills about 90% of the frame, centred.
> Subject: a messy pile of waterlogged old books, swollen covers, rippled pages, a small dark puddle at the base. Variant: a taller, leaning stack of six or seven books, mostly bottle-green leather, one open book splayed on top. Background prop: darker, duller and lower in contrast than a hero object. Nothing else in the image.

### books-soaked-3

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: 3/4 top-down view, about 45° above the object and looking slightly down, the same angle as the game's cannons, lit from the upper left.
> Lighting: soft, even light from the upper left. No strong pools of light, glows or dramatic shadows, and no shadow on the ground (the game adds it).
> Canvas: square 1024 × 1024, transparent background. The object fills about 90% of the frame, centred.
> Subject: a messy pile of waterlogged old books, swollen covers, rippled pages, a small dark puddle at the base. Variant: two small heaps side by side, mostly navy leather with brass corner caps, one big ledger lying across them. Background prop: darker, duller and lower in contrast than a hero object. Nothing else in the image.

## Check in game: batch 4

- [ ] **Angle:** the same 3/4 view as the cannons and the batch 3 furniture.
- [ ] **Scale per tile:** the bucket (0.7 tile) and crate (0.9 tile) read as smaller than the desk beside them; the candles and book piles fill their tiles.
- [ ] **Bucket:** the game's drip falls into the bucket.
- [ ] **Contrast:** dimmer than the towers; only the candle flames are bright.
- [ ] **No baked light or shadow:** the candle glow is the game's; no painted ground shadows.
- [ ] **Book piles:** check them in a layout of the room with other blocked tiles (or temporarily on a known tile); the three variants differ.

---

# Batch 5: Decals (flat floor scatter)

These lie flat on open tiles, so they must not read as obstacles: small, faint, seen straight down, with no shadow and no floor painted around them. The game turns them to various angles.

## book-floating-1 … book-floating-3

Four of them across the floor, 16–18 px each (about a third of a tile), drawn at 85% opacity.

### book-floating-1

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, with no perspective.
> Lighting: even and non-directional, no highlights, no shadow.
> Canvas: square 1024 × 1024, transparent background. The book fills about 85% of the frame, centred.
> Subject: a single old leather book lying flat and soaked, seen from straight above, its cover warped and darkened by water. Variant: crimson leather with a faded gold-tooled border, closed. Low contrast. No floor, no shadow, nothing else in the image.

### book-floating-2

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, with no perspective.
> Lighting: even and non-directional, no highlights, no shadow.
> Canvas: square 1024 × 1024, transparent background. The book fills about 85% of the frame, centred.
> Subject: a single old leather book lying flat and soaked, seen from straight above. Variant: bottle-green leather, lying open face up with its rippled pages fanned, ink run and illegible. Low contrast. No floor, no shadow, nothing else in the image.

### book-floating-3

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, with no perspective.
> Lighting: even and non-directional, no highlights, no shadow.
> Canvas: square 1024 × 1024, transparent background. The book fills about 85% of the frame, centred.
> Subject: a single old leather book lying flat and soaked, seen from straight above. Variant: navy leather, lying open face down like a tent pressed flat, its spine up and a few page edges showing. Low contrast. No floor, no shadow, nothing else in the image.

## pages

Seven loose pages across the floor, 12 px each (a quarter of a tile).

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, with no perspective.
> Lighting: even and non-directional, no highlights, no shadow.
> Canvas: square 1024 × 1024, transparent background. The page fills about 85% of the frame, centred.
> Subject: a single loose book page lying flat, soaked and crumpled at one corner, pale parchment greyed by water, lines of ink running into illegible streaks. Low contrast, not bright white. No floor, no shadow, nothing else in the image.

## grate

Two floor drains, 28 × 20 px each.

> Painterly hand-painted game asset, dark gothic library fantasy, rich dark walnut wood, polished antique brass and gold trim, deep crimson cloth with gold embroidery, warm candlelight, soft rim light, crisp readable silhouette, highly detailed, no text, no watermark. Same look as the game's existing sprites (attached for reference): bold dark outlines, chunky slightly stylised shapes, brass rivets and bands, a storybook painted texture. Setting: a flooded library returns room at midnight, a haunted storybook diorama: wet dark floorboards, standing water, cold blue moonlight from tall windows against small pools of warm lantern light.
> Camera: seen from directly overhead, flat, with no perspective.
> Lighting: even and non-directional, no highlights, no shadow.
> Canvas: landscape 1536 × 1024, transparent background. The grate is seven units wide to five tall, filling the full height and centred.
> Subject: a small rectangular cast-iron floor drain grate seen from straight above: a thick frame with rounded corners and a row of parallel slots, rusty, with darkness below the slots and a thin dark wet ring around the frame fading to transparent. No floorboards painted around it. Flat and low in contrast. Nothing else in the image.

## Check in game: batch 5

- [ ] **Flat:** no decal reads as an obstacle or a blocked tile; nothing casts a shadow.
- [ ] **Scale per tile:** books about a third of a tile, pages a quarter, grates a little over half.
- [ ] **Contrast:** faint next to the runner, the towers and the fruit.
- [ ] **Turned:** they look right at the angles the game lays them (no light from one side).
- [ ] **Last look:** the whole room together at desktop and phone size, with and without reduced motion.
