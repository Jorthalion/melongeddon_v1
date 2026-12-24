import { artHeld } from "../lib/artHold.ts";
import { asset } from "../lib/asset.ts";
import { coarsePointer, lastInput } from "../lib/inputMode.ts";
import { BOARDS, EXIT_COLOR, CANNON, FLOOR, CARPET_DYE, CELL, SIEGE, gateStrip, VERGE_NOTE, bindLeg, carpetLegs, GLOBAL_RANGE, PASSIVE, carpetInReach, reachShape, roundedSpot, roostStageFor, boardLegs, carpetInReachAll, nearestSegment, VAEL_VALUES, type TowerKind, type World } from "./engine";
import { DRAWN_KINDS, drawBoomerangShape, drawCannon, drawGlobeShape, drawPlaneShape, drawQuillShape, drawShot, drawFootShape, drawRoost, drawGreatPlinth } from "./drawCannons.ts";
import {
  STATUS_LOOK,
  applyStatusMotion,
  barFill,
  beginStatusFrame,
  bodyTintAlpha,
  drawStatusAbove,
  drawStatusBody,
  drawStatusGround,
  drawStatusMarks,
  drawPipRow,
  statusLook,
  tintedSprite,
  type Body,
  type Pip,
} from "./drawStatus.ts";
import {
  aimedFruit,
  beginFeedback,
  drawAimBrackets,
  drawAimLine,
  drawGuard,
  drawHoneyFeet,
  drawImpacts,
  drawLandings,
  drawLob,
  drawUpgrades,
  feedback,
  layPips,
  pipsToShow,
  plainFleck,
  type PipRow,
} from "./drawFeedback.ts";
import { calmFleck, calmLine, calmNumbers, calmRing, calmText } from "./drawCalm.ts";
import { BUILD_ANIM, BUILD_FRAME, BUILD_SHEETS } from "./buildAnims.ts";
import { ENEMY_ANIM, ENEMY_FRAME, ENEMY_SHEETS } from "./enemyAnims.ts";
import { POP_ANIM, POP_FRAME, POP_SHEETS } from "./popAnims.ts";
import { TOWER_ANIM, TOWER_FRAME, TOWER_SHEETS } from "./towerAnims.ts";
import { drawMeridian, drawMeridianShelf } from "./drawMeridian.ts";
import { drawBasement, drawBasementFloor, drawBasementFruit, drawSoaked } from "./drawBasement.ts";
import { drawRoomExtension, drawRoomFloor, drawRoomLive, drawRoomOnTowers, drawRoomStatic, onPhoneBoard, ownsCarpet, roomScene } from "./drawRoom.ts";
import "./roomOverflow.ts";
import "./roomStacks.ts";
import "./roomMeridian.ts";
import "./roomBoards.ts";
import "./boardsReading.ts";
import "./boardsHalls.ts";
import "./boardsWork.ts";
import "./boardsOpen.ts";
import { bracketLantern, doorHalo, doorStep, litDoor } from "./roomDoors.ts";
import "./roomAnnex.ts";
import { drawBrawl, drawDropMarker, drawFountain, drawHedge, drawParachute, drawSiegeShape, drawStatue, flagstones, siegeLookOf } from "./drawSiege.ts";

/** The picture for a Coming up chip: the enemy's own sprite (its look, as the board draws it). */
/** Carry (TRICKS): the trail colour of a trick shot carrying fire, a puddle, frost or ink. */
const CARRY_TRAIL = { fire: "255,140,50", wet: "90,170,120", cold: "190,228,245", ink: "60,40,110" } as const;

export function enemySpriteSrc(g: { kind: string; pit?: boolean; borrower?: boolean; native?: string | null; siege?: string | null }): string {
  const src = SPRITE_SRC as Record<string, string>;
  const look =
    g.pit ? "pit"
    : g.borrower ? "borrower"
    : g.native ?? (g.kind === "goose" ? (g.siege === "gosling" ? "gosling" : g.siege === "matriarch" ? "matriarch" : "honker")
    : g.kind === "cat" ? (g.siege === "boxed" ? "boxcat" : g.siege === "para" ? "para" : g.siege === "tank" ? "tank" : g.siege === "general" ? "general" : "whiskers")
    : g.kind);
  return src[look] ?? src[g.kind] ?? "";
}

const SPRITE_SRC = {
  melon: asset("sprites/melon.webp"),
  corn: asset("sprites/corn.webp"),
  pumpkin: asset("sprites/pumpkin.webp"),
  karl: asset("sprites/karl.webp"),
  // Act three fruit: flags on the kinds above, with their own faces.
  pit: asset("sprites/enemy-pit.webp"),
  gall: asset("sprites/enemy-gall.webp"),
  borrower: asset("sprites/enemy-borrower.webp"),
  // The three newest rooms' own fruit (flags on the kinds above), and the Creeping Squash's vine tile.
  express: asset("sprites/enemy-express.webp"),
  parcel: asset("sprites/enemy-parcel.webp"),
  sprout: asset("sprites/enemy-sprout.webp"),
  squash: asset("sprites/enemy-squash.webp"),
  chimer: asset("sprites/enemy-chimer.webp"),
  gargoyle: asset("sprites/enemy-gargoyle.webp"),
  // The Compact Stacks' room fruit and props (drawn by code until the art exists).
  wormgourd: asset("sprites/fruit-wormgourd.webp"),
  wormqueen: asset("sprites/fruit-wormqueen.webp"),
  // The Flooded Basement's room fruit (drawn by code over a melon and a pumpkin until the art exists).
  watermelon: asset("sprites/fruit-watermelon.webp"),
  draingourd: asset("sprites/fruit-draingourd.webp"),
  // The Flooded Basement's floor, water, props and Sump Pump (each drawn by code until its file exists).
  floorBasementLow: asset("sprites/tile-floor-basement-low.webp"),
  floorBasementMid: asset("sprites/tile-floor-basement-mid.webp"),
  floorBasementHigh: asset("sprites/tile-floor-basement-high.webp"),
  waterOverlay: asset("sprites/water-overlay.webp"),
  gaugeProp: asset("sprites/prop-gauge.webp"),
  pipeProp: asset("sprites/prop-pipe.webp"),
  pump: asset("sprites/sig-pump.webp"),
  cocoon: asset("sprites/prop-cocoon.webp"),
  floorCompact: asset("sprites/tile-floor-compact.webp"),
  shelfUnit: asset("sprites/prop-shelf-unit.webp"),
  crankWheel: asset("sprites/prop-crank.webp"),
  tileVine: asset("sprites/tile-vine.webp"),
  // The Siege: geese and cats (flags on the two kinds). Drawn by code until the art exists (docs/art/ENEMY_PROMPTS.md).
  honker: asset("sprites/enemy-honker.webp"),
  gosling: asset("sprites/enemy-gosling.webp"),
  matriarch: asset("sprites/enemy-matriarch.webp"),
  whiskers: asset("sprites/enemy-whiskers.webp"),
  boxcat: asset("sprites/enemy-boxcat.webp"),
  para: asset("sprites/enemy-para.webp"),
  tank: asset("sprites/enemy-tank.webp"),
  general: asset("sprites/enemy-general.webp"),
  base: asset("sprites/cannon-base.webp"),
  barrel: asset("sprites/cannon-barrel.webp"),
  allyBarrel: asset("sprites/pumpkin-barrel.webp"),
  fireBarrel: asset("sprites/fire-barrel.webp"),
  freezeBarrel: asset("sprites/freeze-barrel.webp"),
  still: asset("sprites/still.webp"),
  spitter: asset("sprites/spitter-barrel.webp"),
  ballista: asset("sprites/ballista-barrel.webp"),
  reader: asset("sprites/reader-barrel.webp"),
  ink: asset("sprites/ink-barrel.webp"),
  peeler: asset("sprites/peeler-barrel.webp"),
  bookworm: asset("sprites/bookworm-barrel.webp"),
  bell: asset("sprites/bell.webp"),
  hive: asset("sprites/hive.webp"),
  lantern: asset("sprites/lamp.webp"),
  compost: asset("sprites/compost.webp"),
  shot: asset("sprites/shot-melon.webp"),
  allyShot: asset("sprites/shot-pumpkin.webp"),
  shotFire: asset("sprites/shot-fire.webp"),
  shotIce: asset("sprites/shot-ice.webp"),
  shotMortar: asset("sprites/shot-mortar.webp"),
  floor: asset("sprites/tile-floor.webp"),
  floorRarebooks: asset("sprites/tile-floor-rarebooks.webp"),
  floorArchive: asset("sprites/tile-floor-archive.webp"),
  floorOverflow: asset("sprites/tile-floor-overflow.webp"),
  floorSorting: asset("sprites/tile-floor-sorting.webp"),
  floorGreenhouse: asset("sprites/tile-floor-greenhouse.webp"),
  floorBelltower: asset("sprites/tile-floor-belltower.webp"),
  floorGreathall: asset("sprites/tile-floor-greathall.webp"),
  floorReadingroom: asset("sprites/tile-floor-readingroom.webp"),
  // The Courtyard's flagstones and props (code-drawn fallbacks while they load).
  floorCourtyard: asset("sprites/tile-floor-courtyard.webp"),
  // The Rotunda: its parquet, the desk where the carpets meet, a lamp by each door, a door not open yet.
  floorRotunda: asset("sprites/tile-floor-rotunda.webp"),
  // The Hall of Doors: drawn by code until these exist (checkered marble, the signpost, three exit doors, a CLOSED sign).
  floorHalldoors: asset("sprites/tile-floor-halldoors.webp"),
  signpost: asset("sprites/prop-signpost.webp"),
  closedSign: asset("sprites/prop-closed-sign.webp"),
  doorReading: asset("sprites/door-reading.webp"),
  doorKitchens: asset("sprites/door-kitchens.webp"),
  doorRestricted: asset("sprites/door-restricted.webp"),
  rotundaDesk: asset("sprites/prop-rotunda-desk.webp"),
  doorLamp: asset("sprites/prop-door-lamp.webp"),
  boardedStairs: asset("sprites/prop-boarded-stairs.webp"),
  hedge: asset("sprites/prop-hedge.webp"),
  statue: asset("sprites/prop-statue.webp"),
  fountain: asset("sprites/prop-fountain.webp"),
  // Floor marks on the carpet, painted pointing right (the way the carpet runs).
  tileBelt: asset("sprites/tile-belt.webp"),
  tileStairs: asset("sprites/tile-stairs.webp"),
  tileBed: asset("sprites/tile-bed.webp"),
  chuteProp: asset("sprites/prop-returns-chute.webp"),
  // Each room's own furniture (on its shelf cells) and exit.
  archiveCabinet: asset("sprites/prop-archive-cabinet.webp"),
  archiveVault: asset("sprites/prop-archive-vault.webp"),
  rarebooksCase: asset("sprites/prop-rarebooks-case.webp"),
  rarebooksDoor: asset("sprites/prop-rarebooks-door.webp"),
  annexStorage: asset("sprites/prop-annex-storage.webp"),
  annexHatch: asset("sprites/prop-annex-hatch.webp"),
  sortingCage: asset("sprites/prop-sorting-cage.webp"),
  sortingDoor: asset("sprites/prop-sorting-door.webp"),
  greenhousePlanter: asset("sprites/prop-greenhouse-planter.webp"),
  greenhouseDoor: asset("sprites/prop-greenhouse-door.webp"),
  belltowerBeam: asset("sprites/prop-belltower-beam.webp"),
  belltowerDoor: asset("sprites/prop-belltower-door.webp"),
  bellFrame: asset("sprites/prop-bell.webp"),
  shotSeed: asset("sprites/shot-seed.webp"),
  shotFly: asset("sprites/shot-fly.webp"),
  shotInk: asset("sprites/shot-ink.webp"),
  shotPeel: asset("sprites/shot-peel.webp"),
  shotWorm: asset("sprites/shot-worm.webp"),
  carpet: asset("sprites/tile-carpet.webp"),
  corner: asset("sprites/tile-carpet-corner.webp"),
  /** The rounded ("path") carpet's fabric: a seamless damask, filled along the band. */
  carpetPath: asset("sprites/carpet-path-fabric.webp"),
  shelf: asset("sprites/tile-shelf.webp"),
  door: asset("sprites/prop-stacks.webp"),
  catalogue: asset("sprites/sig-catalogue.webp"),
  cauldron: asset("sprites/sig-cauldron.webp"),
  trebuchet: asset("sprites/sig-trebuchet.webp"),
  scales: asset("sprites/sig-scales.webp"),
  desk: asset("sprites/sig-desk.webp"),
  flask: asset("sprites/sig-flask.webp"),
  copycat: asset("sprites/sig-copycat.webp"),
  stomp: asset("sprites/sig-stomp.webp"),
  honey: asset("sprites/sig-honey.webp"),
  mimic: asset("sprites/sig-mimic.webp"),
  lectern: asset("sprites/sig-lectern.webp"),
  quackliber: asset("sprites/sig-quackliber.webp"),
  // Quackarot's Anti-Geese Protocol, Pamphlet and Instant Quackmission.
  geese: asset("sprites/sig-geese.webp"),
  // The Post: the megaphone launcher (the speech-bubble signpost, sig-post.webp, is kept but not drawn).
  pamphlet: asset("sprites/sig-pamphlet.webp"),
  /** A Quack-Liber ki blast in flight (drawn by code while it loads). */
  ki: asset("sprites/fly-ki.webp"),
  driver: asset("sprites/sig-driver.webp"),
  // Asser's Lion Blade (the code-drawn sword is only a fallback while it loads).
  lionblade: asset("sprites/sig-lionblade.webp"),
  // Vaelithra's third and fourth (not painted yet: drawn by code until these exist; prompts in docs/art/PROMPTS.md).
  underlings: asset("sprites/sig-underlings.webp"),
  spire: asset("sprites/sig-spire.webp"),
  // Sir Michael's second and third: the Dragon Gate, and the Dragon's Roost at each stage (egg, Whelp, Drake, Great Dragon).
  // Painted; the code-drawn stand-ins only show while a file loads.
  gourdgate: asset("sprites/sig-dragongate.webp"),
  roost0: asset("sprites/sig-roost-egg.webp"),
  roost1: asset("sprites/sig-roost-whelp.webp"),
  roost2: asset("sprites/sig-roost-drake.webp"),
  roost3: asset("sprites/sig-roost-dragon.webp"),
  /** The Great Dragon's breath (a drawn blue fireball while it loads). */
  flyBombard: asset("sprites/fly-dragonfire.webp"),
  portcullis: asset("sprites/fly-portcullis.webp"),
  flyQuack: asset("sprites/fly-quack.webp"),
  // Trick cannons, and what they throw.
  boomerang: asset("sprites/trick-boomerang.webp"),
  orrery: asset("sprites/trick-orrery.webp"),
  plane: asset("sprites/trick-plane.webp"),
  quill: asset("sprites/trick-quill.webp"),
  globe: asset("sprites/trick-globe.webp"),
  press: asset("sprites/heavy-press.webp"),
  organ: asset("sprites/heavy-organ.webp"),
  scope: asset("sprites/heavy-scope.webp"),
  flyBoomerang: asset("sprites/fly-boomerang.webp"),
  flyPlane: asset("sprites/fly-plane.webp"),
  flyQuill: asset("sprites/fly-quill.webp"),
  flySheet: asset("sprites/fly-sheet.webp"),
  flyStomp: asset("sprites/fly-stomp.webp"),
  flyGlobe: asset("sprites/fly-globe.webp"),
  honeyPrint: asset("sprites/honey-print.webp"),
  planetGold: asset("sprites/fly-planet-gold.webp"),
  planetBlue: asset("sprites/fly-planet-blue.webp"),
  planetRed: asset("sprites/fly-planet-red.webp"),
} as const;

type SpriteName = keyof typeof SPRITE_SRC;

let sprites: Partial<Record<SpriteName, HTMLImageElement>> | null = null;
const NO_SPRITES: Partial<Record<SpriteName, HTMLImageElement>> = {};

function getSprites() {
  if (sprites) return sprites;
  if (artHeld()) return NO_SPRITES;
  if (typeof window === "undefined") return {};
  sprites = {};
  for (const name of Object.keys(SPRITE_SRC) as SpriteName[]) {
    const img = new Image();
    img.decoding = "async";
    img.src = SPRITE_SRC[name];
    sprites[name] = img;
  }
  return sprites;
}

let strips: Record<string, HTMLImageElement> | null = null;

/** The towers' and enemies' animation strips (made in Blender by scripts/animate-sprites.py), loaded on first use. */
function getStrips() {
  if (strips) return strips;
  if (typeof window === "undefined") return {};
  strips = {};
  const load = (key: string, file: string) => {
    const img = new Image();
    img.decoding = "async";
    img.src = asset(`sprites/anim/${file}.webp`);
    strips![key] = img;
  };
  for (const kind of Object.keys(TOWER_SHEETS)) load(kind, kind);
  for (const look of Object.keys(ENEMY_SHEETS)) load(`enemy-${look}`, `enemy-${look}`);
  for (const look of Object.keys(POP_SHEETS)) load(`pop-${look}`, `pop-${look}`);
  for (const kind of Object.keys(BUILD_SHEETS)) load(`build-${kind}`, `build-${kind}`);
  return strips;
}

/** An enemy's walk and flinch, drawing only: its own walk clock (slowed or stopped with it) and when it was last hurt. */
type EnemyMotion = { walk: number; since: number };
const enemySeen = new WeakMap<object, { hp: number; hitAt: number; walk: number; last: number }>();

function enemyMotion(e: { id: number; hp: number }, now: number, pace: number): EnemyMotion {
  let seen = enemySeen.get(e);
  if (!seen) {
    seen = { hp: e.hp, hitAt: -Infinity, walk: (e.id * 0.37) % 1, last: now };
    enemySeen.set(e, seen);
  }
  const dt = Math.max(0, Math.min(0.25, now - seen.last));
  seen.walk += dt * pace;
  seen.last = now;
  // A hit: health dropped. Under rapid fire it restarts only once the last flinch is mostly over.
  if (e.hp < seen.hp - 1e-6 && now - seen.hitAt > (ENEMY_ANIM.hit / ENEMY_ANIM.hitFps) * 0.6) seen.hitAt = now;
  seen.hp = e.hp;
  return { walk: seen.walk, since: now - seen.hitAt };
}

/**
 * How a tower is moving right now: seconds since its last shot, where it is in its idle loop, and how far
 * built it is (0 just placed, 1 standing; a sold tower's ghost runs it back to 0). Drawing only.
 */
type TowerMotion = { since: number; phase: number; build: number };
const NO_MOTION: TowerMotion = { since: Infinity, phase: 0, build: 1 };
const shotSeen = new WeakMap<object, { cd: number; at: number; born: number }>();
const BUILD_TIME = BUILD_ANIM.build / BUILD_ANIM.buildFps;

/**
 * The world being drawn, and its clock when it was first drawn: towers already there then came with it (a
 * loaded night) and aren't built in front of you; fruit gone then didn't pop. Ghosts are what's left of what
 * went: a popped fruit's last look, a sold tower.
 */
let drawnWorld: World | null = null;
let drawnSince = 0;
type PopGhost = { key: string; x: number; y: number; height: number; faceLeft: boolean; at: number };
type EnemyLast = Omit<PopGhost, "at">;
let lastEnemies = new Map<object, EnemyLast>();
let popGhosts: PopGhost[] = [];
type SoldGhost = { t: World["towers"][number]; at: number };
let lastTowers = new Set<World["towers"][number]>();
let soldGhosts: SoldGhost[] = [];

function watchWorld(world: World) {
  if (world === drawnWorld && world.anim >= drawnSince) return;
  drawnWorld = world;
  drawnSince = world.anim;
  lastEnemies = new Map();
  popGhosts = [];
  lastTowers = new Set(world.towers);
  soldGhosts = [];
}

/** A shot shows as its cooldown jumping back up; remember when (on the world's clock). A tower first seen after the world's first frame was just built. */
function motionOf(tower: { id: number; cd: number }, now: number): TowerMotion {
  let seen = shotSeen.get(tower);
  if (!seen) {
    seen = { cd: tower.cd, at: -Infinity, born: now - drawnSince < 0.05 ? -Infinity : now };
    shotSeen.set(tower, seen);
  } else {
    if (tower.cd > seen.cd + 0.01) seen.at = now;
    seen.cd = tower.cd;
  }
  const age = now - seen.born;
  return { since: now - seen.at, phase: (tower.id * 5) % TOWER_ANIM.idle, build: age >= 0 ? Math.min(1, age / BUILD_TIME) : 1 };
}

/** The build frame for a tower that far built, or -1 once it stands. */
function buildFrame(motion: TowerMotion) {
  return motion.build >= 1 ? -1 : Math.max(0, Math.min(BUILD_ANIM.build - 1, Math.floor(motion.build * BUILD_ANIM.build)));
}

/** Popped fruit: each plays its Blender pop strip once where it last stood. */
function drawPopGhosts(ctx: CanvasRenderingContext2D, now: number) {
  popGhosts = popGhosts.filter((g) => now - g.at < POP_ANIM.pop / POP_ANIM.popFps && now >= g.at);
  for (const g of popGhosts) {
    const sheet = POP_SHEETS[g.key];
    const strip = getStrips()[`pop-${g.key}`];
    if (!sheet || !ready(strip)) continue;
    const frame = Math.min(POP_ANIM.pop - 1, Math.floor((now - g.at) * POP_ANIM.popFps));
    const s = g.height / POP_FRAME.px;
    const dw = sheet.w * s;
    const dh = sheet.h * s;
    ctx.save();
    ctx.translate(g.x, g.y);
    if (g.faceLeft) ctx.scale(-1, 1);
    ctx.drawImage(strip, frame * sheet.w, 0, sheet.w, sheet.h, -dw / 2, g.height / 2 + POP_FRAME.foot * POP_FRAME.px * s - dh, dw, dh);
    ctx.restore();
  }
}

/** How far a turning barrel is kicked back along its aim (px), just after a shot. */
function recoil(motion: TowerMotion) {
  const RECOIL = 0.16;
  return motion.since < RECOIL ? (1 - motion.since / RECOIL) * 3.5 : 0;
}

/**
 * A tower's animated painting: the strip's current frame, scaled so the painting inside it fits maxW × maxH
 * with its base at baseY (as the still painting would be drawn). False if the strip isn't there.
 */
function drawStrip(ctx: CanvasRenderingContext2D, kind: TowerKind, painting: HTMLImageElement, x: number, baseY: number, maxW: number, maxH: number, now: number, motion: TowerMotion) {
  const sheet = TOWER_SHEETS[kind];
  const strip = sheet && getStrips()[kind];
  if (!sheet || !ready(strip)) return false;
  const ar = painting.naturalWidth / painting.naturalHeight;
  const h = Math.min(maxH, maxW / ar);
  const s = h / TOWER_FRAME.px;
  // Going up (or, sold, coming down): its build strip instead.
  const bf = buildFrame(motion);
  const bsheet = BUILD_SHEETS[kind];
  const bstrip = getStrips()[`build-${kind}`];
  if (bf >= 0 && bsheet && ready(bstrip)) {
    const bw = bsheet.w * s;
    const bh = bsheet.h * s;
    ctx.drawImage(bstrip, bf * bsheet.w, 0, bsheet.w, bsheet.h, x - bw / 2, baseY + BUILD_FRAME.foot * BUILD_FRAME.px * s - bh, bw, bh);
    return true;
  }
  const frame =
    motion.since >= 0 && motion.since < TOWER_ANIM.fire / TOWER_ANIM.fireFps
      ? TOWER_ANIM.idle + Math.min(TOWER_ANIM.fire - 1, Math.floor(motion.since * TOWER_ANIM.fireFps))
      : Math.floor(now * TOWER_ANIM.idleFps + motion.phase) % TOWER_ANIM.idle;
  const w = sheet.w * s;
  const fh = sheet.h * s;
  ctx.drawImage(strip, frame * sheet.w, 0, sheet.w, sheet.h, x - w / 2, baseY + TOWER_FRAME.foot * TOWER_FRAME.px * s - fh, w, fh);
  return true;
}

/** True once every sprite has loaded (or failed), so a still picture can stop redrawing. */
export function spritesSettled(): boolean {
  const all = Object.values(getSprites());
  return all.length > 0 && all.every((img) => img.complete);
}

function ready(img: HTMLImageElement | undefined): img is HTMLImageElement {
  return !!img && img.complete && img.naturalWidth > 0;
}

function blit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  height: number,
  rot = 0,
) {
  const w = height * (img.naturalWidth / img.naturalHeight);
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(img, -w / 2, -height / 2, w, height);
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * A room scene's walls carried on into the canvas space above and below the board (portrait phones), in world
 * coordinates; `spare` is how far that space reaches past the frame. Boards without one get nothing, or with `plain` a plain library wall and floor (phones).
 */
export function drawRoomBeyond(ctx: CanvasRenderingContext2D, world: World, spare: { t: number; b: number }, plain = false) {
  drawRoomExtension(ctx, world, getSprites(), spare, plain);
}

const tilePatterns = new WeakMap<HTMLImageElement, CanvasPattern>();
/**
 * A loaded painting as a repeating fill, made once from a canvas copy of it. Chrome sends a pattern made straight from
 * an image down a slow path on every fill: on a phone's full-screen canvas that halved the old rooms' frame rate.
 * Phones only: the copy is sampled a shade differently, and desktops keep their floors to the pixel.
 */
function tilePattern(ctx: CanvasRenderingContext2D, img: HTMLImageElement): CanvasPattern | null {
  if (!onPhoneBoard()) return ctx.createPattern(img, "repeat");
  let pattern = tilePatterns.get(img) ?? null;
  if (!pattern) {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext("2d")!.drawImage(img, 0, 0);
    pattern = ctx.createPattern(c, "repeat");
    if (pattern) tilePatterns.set(img, pattern);
  }
  return pattern;
}

export function drawWorld(ctx: CanvasRenderingContext2D, world: World) {
  watchWorld(world);
  beginFeedback(ctx, world, onPhoneBoard());
  const shake = world.shake;
  const ox = shake ? (Math.random() - 0.5) * shake : 0;
  const oy = shake ? (Math.random() - 0.5) * shake : 0;
  ctx.save();
  ctx.translate(ox, oy);

  const g = ctx.createLinearGradient(0, 0, 0, world.h);
  g.addColorStop(0, "#1b1418");
  g.addColorStop(1, "#100c0e");
  ctx.fillStyle = g;
  ctx.fillRect(-8, -8, world.w + 16, world.h + 16);

  const art = getSprites();
  const ownFloor = ({
    rarebooks: art.floorRarebooks,
    archive: art.floorArchive,
    overflow: art.floorOverflow,
    sorting: art.floorSorting,
    greenhouse: art.floorGreenhouse,
    belltower: art.floorBelltower,
    greathall: art.floorGreathall,
    readingroom: art.floorReadingroom,
    courtyard: art.floorCourtyard,
    rotunda: art.floorRotunda,
    halldoors: art.floorHalldoors,
    compact: art.floorCompact,
  } as Partial<Record<string, HTMLImageElement>>)[lookOf(world)];
  const floor = ready(ownFloor) ? ownFloor : art.floor;
  // A room drawn as a place (drawRoom.ts): its own layered floor, furniture, walls and light.
  const scene = roomScene(world);
  if (scene) {
    drawRoomFloor(ctx, world, scene, art);
  } else if (world.hud.map === "basement") {
    // Low flagstones, middle flags and high pallets, by code until the painted tiles exist.
    drawBasementFloor(ctx, world, art);
  } else if (world.hud.map === "compact" && !ready(ownFloor)) {
    // Concrete with steel tracks under each bay, by code until the painted tile exists.
    ctx.fillStyle = "#57554f";
    ctx.fillRect(0, 0, world.w, world.h);
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    for (let i = 0; i < 160; i++) ctx.fillRect(((i * 97) % world.w), ((i * 61) % world.h), 2, 2);
    ctx.strokeStyle = "rgba(190,196,200,0.35)";
    ctx.lineWidth = 2;
    for (const b of BOARDS.compact.bays ?? [])
      for (let c = b.cols[0]; c <= b.cols[1]; c++)
        for (const dx of [0.25, 0.75]) {
          ctx.beginPath();
          ctx.moveTo(c * CELL + CELL * dx, b.rows[0] * CELL);
          ctx.lineTo(c * CELL + CELL * dx, (b.rows[1] + 1) * CELL);
          ctx.stroke();
        }
    ctx.fillStyle = "rgba(16,12,14,0.3)";
    ctx.fillRect(0, 0, world.w, world.h);
  } else if (world.hud.map === "halldoors" && !ready(ownFloor)) {
    // Checkered marble by code until the painted tile exists.
    ctx.fillStyle = marble(ctx);
    ctx.fillRect(0, 0, world.w, world.h);
    ctx.fillStyle = "rgba(16,12,14,0.42)";
    ctx.fillRect(0, 0, world.w, world.h);
  } else if (world.hud.map === "courtyard" && !ready(ownFloor)) {
    // Flagstones by code while the painted tile loads.
    ctx.fillStyle = flagstones(ctx);
    ctx.fillRect(0, 0, world.w, world.h);
    ctx.fillStyle = "rgba(16,12,14,0.3)";
    ctx.fillRect(0, 0, world.w, world.h);
  } else if (ready(floor)) {
    const pattern = tilePattern(ctx, floor);
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, world.w, world.h);
      ctx.fillStyle = "rgba(16,12,14,0.38)";
      ctx.fillRect(0, 0, world.w, world.h);
    }
    if (world.hud.map === "compact") {
      // The painted floor has no rails: steel tracks under each bay, so the shelves still look like they roll.
      ctx.strokeStyle = "rgba(190,196,200,0.3)";
      ctx.lineWidth = 2;
      for (const b of BOARDS.compact.bays ?? [])
        for (let c = b.cols[0]; c <= b.cols[1]; c++)
          for (const dx of [0.25, 0.75]) {
            ctx.beginPath();
            ctx.moveTo(c * CELL + CELL * dx, b.rows[0] * CELL);
            ctx.lineTo(c * CELL + CELL * dx, (b.rows[1] + 1) * CELL);
            ctx.stroke();
          }
    }
  }
  const look = ROOM_LOOK[lookOf(world)];
  if (!scene && look?.floor && ready(floor)) {
    // The room's colour wash, over its own painted tile as well as the shared one.
    ctx.save();
    ctx.globalCompositeOperation = "color";
    ctx.globalAlpha = look.floor[1];
    ctx.fillStyle = look.floor[0];
    ctx.fillRect(0, 0, world.w, world.h);
    ctx.restore();
  }

  if (!scene || scene.classicShelves?.(world)) drawShelves(ctx, world, art);
  // A room with its own runner draws it in its floor layer; every other board lays the square tiles.
  if (!ownsCarpet(world)) drawCarpet(ctx, world, art);
  // A room's carpet marks, walls, furniture and shade go over the carpet and under its door.
  if (scene) drawRoomStatic(ctx, world, scene, art);
  drawCarpetEnds(ctx, world, art);
  // On a rounded carpet, floors, vines and puddles stay inside the band (a bed on a turn doesn't poke out).
  ctx.save();
  if (isBand(world)) ctx.clip(bandShape(world.points));
  drawFloors(ctx, world, art);
  drawVines(ctx, world, art);
  ctx.restore();
  if (look?.light && !scene?.ownLight) drawRoomLight(ctx, world, look.light);
  ctx.save();
  if (isBand(world)) ctx.clip(bandShape(world.points));
  ctx.restore();
  drawBasement(ctx, world, art);
  drawBell(ctx, world);
  drawFountainProp(ctx, world, art);
  drawDrops(ctx, world);
  if (BOARDS[world.hud.map].dark) drawDark(ctx, world);
  // A room's lamps and its moving water and dust, still under every tower and fruit.
  if (scene) drawRoomLive(ctx, world, scene, art);

  const hover = world.hover;
  const placing = world.hud.phase === "prep" || world.hud.phase === "combat";
  if (hover && placing) {
    const path = world.pathCells.has(`${hover.c},${hover.r}`);
    const verge = world.vergeCells.has(`${hover.c},${hover.r}`);
    const taken = world.towers.some((t) => t.c === hover.c && t.r === hover.r);
    const cx = hover.c * CELL + CELL / 2;
    const cy = hover.r * CELL + CELL / 2;
    const open = !path && !taken && !verge;
    if (open && world.hud.canPlace) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      drawTower(ctx, cx, cy, 0, world.hud.build, world.hud.build === "mortar", false, art, world.anim);
      ctx.restore();
      drawReach(ctx, world, cx, cy, world.hud.build, world.hud.placeRange, null, true);
      ctx.strokeStyle = "rgba(198,161,90,0.85)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(hover.c * CELL + 3, hover.r * CELL + 3, CELL - 6, CELL - 6);
    } else if (!open) {
      ctx.strokeStyle = "rgba(226,59,74,0.65)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(hover.c * CELL + 3, hover.r * CELL + 3, CELL - 6, CELL - 6);
      if (verge && !taken) {
        // A verge: the carpet's diagonal half-covers it.
        ctx.save();
        ctx.font = "600 12px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        const w = ctx.measureText(VERGE_NOTE).width + 10;
        const ty = hover.r === 0 ? cy + CELL / 2 + 20 : cy - CELL / 2 - 4;
        ctx.fillStyle = "rgba(20,14,18,0.85)";
        ctx.fillRect(cx - w / 2, ty - 17, w, 18);
        ctx.fillStyle = "#f3e2c4";
        ctx.fillText(VERGE_NOTE, cx, ty);
        ctx.restore();
      }
    }
  }

  // The back room: an upgrade under the pointer shows each tower's reach now and with it.
  for (const ring of world.hud.shopRings) {
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(243,226,196,0.35)";
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.now, 0, Math.PI * 2);
    ctx.stroke();
    if (Math.abs(ring.next - ring.now) > 0.5) {
      ctx.strokeStyle = "rgba(230,195,106,0.95)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.lineDashOffset = -world.anim * 18;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.next, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // The Post (pamphlet)'s straight: while placing one, while one is selected, and (between waves) every one's.
  {
    const legs = boardLegs(world);
    const shown = new Set<number>();
    if (hover && placing && world.hud.build === "pamphlet" && world.hud.canPlace) shown.add(bindLeg(legs, hover.c, hover.r));
    for (const t of world.towers) {
      if (t.kind !== "pamphlet") continue;
      if (t.id === world.hud.selected || world.hud.phase === "prep") shown.add(t.leg ?? -1);
    }
    for (const i of shown) if (legs[i]) drawLegWash(ctx, legs[i]);
  }

  const selected = world.towers.find((t) => t.id === world.hud.selected);
  if (selected) {
    const kind = selected.kind === "copycat" && selected.copy ? selected.copy.kind : selected.kind;
    drawReach(ctx, world, selected.x, selected.y, kind, world.hud.range, selected, false);
  }

  // Juice stains where fruit popped: a blob with a few droplets, fading out.
  for (const st of world.stains) {
    const a = Math.min(1, st.life / st.max / 0.5) * 0.55;
    ctx.globalAlpha = a;
    ctx.fillStyle = st.color;
    ctx.beginPath();
    ctx.ellipse(st.x, st.y + 4, st.r, st.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const ang = st.seed * 0.37 + i * 1.07;
      const d = st.r * (1.05 + ((st.seed * (i + 3)) % 7) / 14);
      const dr = 1.5 + ((st.seed + i * 5) % 4);
      ctx.beginPath();
      ctx.arc(st.x + Math.cos(ang) * d, st.y + 4 + Math.sin(ang) * d * 0.62, dr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Serpent Quill's Written line: fading ink dots.
  for (const w of world.writing ?? []) {
    ctx.fillStyle = `rgba(59,79,143,${0.5 * Math.min(1, w.life)})`;
    ctx.beginPath();
    ctx.arc(w.x, w.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const pool of world.pools) {
    const a = Math.max(0, pool.life / pool.max);
    if (pool.crater) {
      // Ground Pound: a dark dent in the carpet with cracks running out of it.
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.fillStyle = "rgba(30,18,14,0.55)";
      ctx.beginPath();
      ctx.ellipse(pool.x, pool.y, pool.r * 0.8, pool.r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,206,110,0.55)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(pool.x, pool.y, pool.r * 0.8, pool.r * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(20,12,10,0.8)";
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + (pool.x % 7);
        const r1 = pool.r * 0.55;
        const r2 = pool.r * (0.95 + ((i * 37) % 10) / 40);
        ctx.beginPath();
        ctx.moveTo(pool.x + Math.cos(ang) * r1, pool.y + Math.sin(ang) * r1 * 0.7);
        ctx.lineTo(pool.x + Math.cos(ang + 0.15) * (r1 + r2) / 2, pool.y + Math.sin(ang + 0.15) * ((r1 + r2) / 2) * 0.7);
        ctx.lineTo(pool.x + Math.cos(ang - 0.05) * r2, pool.y + Math.sin(ang - 0.05) * r2 * 0.7);
        ctx.stroke();
      }
      ctx.restore();
    } else if (pool.hot) {
      ctx.fillStyle = `rgba(232,136,58,${0.45 * a})`;
      ctx.beginPath();
      ctx.arc(pool.x, pool.y, pool.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(230,195,106,${0.55 * a})`;
      ctx.beginPath();
      ctx.arc(pool.x, pool.y - 2, pool.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (pool.honey && ready(art.honeyPrint)) {
      // Honeyed Heel: the painted footprint, toes pointing the way the fruit walk, fading out at the end.
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.6) * 0.9;
      blitFit(ctx, art.honeyPrint, pool.x, pool.y, pool.r * 2.3, pool.r * 1.6, pool.rot ?? 0);
      ctx.restore();
    } else if (pool.honey) {
      // Honeyed Heel: a glossy amber footprint, toes pointing the way the fruit walk.
      ctx.save();
      ctx.translate(pool.x, pool.y);
      ctx.rotate(pool.rot ?? 0);
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.fillStyle = "rgba(214,150,40,0.55)";
      ctx.beginPath();
      ctx.ellipse(-3, 0, pool.r * 0.72, pool.r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(240,184,74,0.75)";
      ctx.beginPath();
      ctx.ellipse(-4, 0, pool.r * 0.55, pool.r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      [-8, -3, 2, 6, 10].forEach((dy, i) => {
        ctx.beginPath();
        ctx.arc(pool.r * 0.62 - Math.abs(dy) * 0.25, dy * 0.9, i === 0 ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = "rgba(255,240,200,0.55)";
      ctx.beginPath();
      ctx.ellipse(-8, -4, 5, 2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (pool.toxic) {
      // R&D Cauldron puddle.
      ctx.fillStyle = `rgba(80,190,90,${0.32 * a})`;
      ctx.beginPath();
      ctx.arc(pool.x, pool.y, pool.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(190,255,170,${0.5 * a})`;
      for (let i = 0; i < 3; i++) {
        const ang = world.anim * 1.3 + i * 2.1;
        ctx.beginPath();
        ctx.arc(pool.x + Math.cos(ang) * pool.r * 0.5, pool.y + Math.sin(ang) * pool.r * 0.4, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = `rgba(226,59,74,${0.28 * a})`;
      ctx.beginPath();
      ctx.arc(pool.x, pool.y, pool.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Status trails on the carpet (scorch, drips, honey prints, frost), under the fruit.
  const statusOpts = beginStatusFrame(ctx);
  if (STATUS_LOOK.on) drawStatusMarks(ctx, world);
  if (feedback.mortar) drawLandings(ctx, world);

  // Galls last, so a rider is never hidden under the pumpkin walking behind its host.
  const band = isBand(world);
  // The selected tower's current target (a Copycat aims through its copy).
  const aimed = feedback.aim ? aimedFruit(world)?.e : undefined;
  // Where a point on a rounded carpet is drawn, and the pip rows kept for after the last fruit.
  const drawnSpot = (p: { x: number; y: number }) => (band ? (roundedSpot(world.points, p.x, p.y) ?? p) : p);
  const pipRows: PipRow<Pip>[] = [];
  // Fruit that just popped, under the living ones; then note where each painted fruit is, for its own pop.
  drawPopGhosts(ctx, world.anim);
  const seenNow = new Map<object, EnemyLast>();
  for (const e of [...world.enemies.filter((f) => !f.gall), ...world.enemies.filter((f) => f.gall)]) {
    // On a rounded carpet, a fruit at a turn is drawn on the curve (its rules position stays on the corner).
    const drawn = band ? roundedSpot(world.points, e.x, e.y) : null;
    ctx.save();
    if (drawn) ctx.translate(drawn.x - e.x, drawn.y - e.y);
    // What its statuses look like (drawStatus.ts): body, particles, ground, pips, motion.
    const sl = STATUS_LOOK.on ? statusLook(e, world, statusOpts) : null;
    if (!sl && e.chill > 0) {
      ctx.strokeStyle = "rgba(106,74,138,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 8, e.r + 6, e.r * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const route = world.routes[e.route ?? 0] ?? world.points;
    const next = route[Math.min(e.wp, route.length - 1)];
    // Walked back (Instant Quackmission, panic, a scatter): it turns to face the way it's going.
    const faceLeft = (next ? next.x < e.x - 4 : false) !== Boolean(sl?.motion.faceBack);
    // A goose or a cat wears its variant's face. A Parcel out of its paper is a plain pumpkin.
    const siegeLook = siegeLookOf(e);
    const look: Look | null =
      siegeLook ?? (e.pit ? "pit" : e.gall ? "gall" : e.borrower ? "borrower" : e.native === "parcel" && !e.wrapped ? null : (e.native ?? null));
    // A paratrooper coming down floats in from above, under its canopy.
    const falling = (e.descend ?? 0) > 0 ? (e.descend ?? 0) / SIEGE.dropFall : 0;
    if (falling > 0) {
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.r * 0.8, e.r * (1.2 - falling * 0.6), e.r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(0, -falling * 46);
      drawParachute(ctx, e.x, e.y, e.r, falling);
    }
    if ((e.rallied ?? 0) > 0 && !e.boss) {
      // Rallied by the Matriarch: speed lines behind it.
      ctx.strokeStyle = "rgba(255,214,120,0.7)";
      ctx.lineWidth = 1.5;
      const back = next && next.x < e.x - 4 ? 1 : -1;
      for (const dy of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(e.x + back * (e.r + 3), e.y + dy);
        ctx.lineTo(e.x + back * (e.r + 12), e.y + dy);
        ctx.stroke();
      }
    }
    // Instant Quackmission: two feathers to the forehead and a twinkle over a fruit that blinked back.
    if ((e.driven ?? 0) > 0) {
      ctx.save();
      ctx.translate(e.x, e.y - e.r - 12);
      const tw = 0.6 + Math.sin(world.anim * 18 + e.id) * 0.4;
      ctx.fillStyle = `rgba(255,244,200,${0.6 + tw * 0.4})`;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + world.anim * 3;
        const rr = i % 2 ? 2 : 6 * (0.7 + tw * 0.3);
        if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      // Two little feather-fingers, raised.
      ctx.strokeStyle = "rgba(255,244,200,0.85)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      for (const dx of [-9, -5]) {
        ctx.beginPath();
        ctx.moveTo(dx, 5);
        ctx.lineTo(dx + 1, -2);
        ctx.stroke();
      }
      ctx.restore();
    }
    // A gall's mark is what it does: a pulsing green thread to the fruit it is healing.
    const host = e.gall && e.mends != null ? world.enemies.find((o) => o.id === e.mends && o.hp > 0) : undefined;
    if (host) {
      const pulse = 0.55 + Math.sin(world.anim * 6) * 0.25;
      ctx.save();
      ctx.strokeStyle = `rgba(150,235,90,${pulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -world.anim * 30;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(host.x, host.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(150,235,90,${pulse})`;
      ctx.font = "bold 18px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("+", host.x + 20, host.y - 20);
      ctx.restore();
    }
    const painted = look != null && ready(art[look]);
    const quiet = (world.bell?.quiet ?? 0) > 0;
    const worm = e.native === "wormgourd" || e.native === "wormqueen";
    // A Bookworm in the shelves is half hidden: drawn by code there (the painting can't show it), painted on open carpet.
    const hidden = worm && (BOARDS[world.hud.map].bays ?? []).some((b) => {
      const c = Math.floor(e.x / CELL);
      const r = Math.floor(e.y / CELL);
      return c >= b.cols[0] && c <= b.cols[1] && r >= b.rows[0] && r <= b.rows[1];
    });
    const shape = (!painted && (siegeLook || e.native === "sprout" || e.native === "gargoyle" || worm)) || hidden;
    // Whether a painted sprite is drawn (it takes its body look as a pre-tinted copy); a code-drawn one gets an overlay.
    const sprite = !shape && ready(painted ? art[look] : e.kind === "goose" || e.kind === "cat" ? undefined : art[e.kind]);
    // Status looks are sized to what's drawn: a painted sprite is bigger than the fruit's hit radius.
    const drawnR = sprite ? ((painted && look ? LOOK_H[look] : (UNIT_H as Record<string, number>)[e.kind]) ?? e.r * 2.4) * 0.42 : e.r;
    const se = drawnR === e.r ? e : { ...e, r: drawnR };
    if (sl) drawStatusGround(ctx, se, sl, world.anim);
    if (feedback.status) drawHoneyFeet(ctx, e, drawnR);
    ctx.save();
    if (sl) applyStatusMotion(ctx, se, sl, world.anim);
    const stretch = sl?.extras.stretch ? STATUS_LOOK.stretch : 0;
    if (!painted && siegeLook) drawSiegeShape(ctx, siegeLook, e.x, e.y, e.r, e.hp / e.maxHp, world.anim, e.boss, faceLeft, Boolean(e.leader), stretch);
    else if (!painted && e.native === "sprout") drawSproutShape(ctx, e.x, e.y, e.r, e.hp / e.maxHp, world.anim);
    else if (!painted && e.native === "gargoyle") drawGargoyleShape(ctx, e.x, e.y, e.r, e.hp / e.maxHp, world.anim, quiet);
    else if ((!painted || hidden) && worm) drawWormShape(ctx, e.x, e.y, e.r, e.hp / e.maxHp, world.anim, hidden, e.native === "wormqueen", faceLeft);
    else
      drawEnemy(ctx, e.kind, e.x, e.y, e.r, e.hp / e.maxHp, world.anim, e.boss, art, faceLeft, painted ? look : null, {
        bob: sl ? sl.motion.bob : 1,
        tint: sl?.body ? { body: sl.body, alpha: bodyTintAlpha(sl, world.anim) } : null,
        motion: enemyMotion(e, world.anim, (sl ? sl.motion.bob : 1) * (e.boss ? 0.6 : 1)),
      });
    if (!painted && (e.native === "watermelon" || e.native === "draingourd")) drawBasementFruit(ctx, e.native, e.x, e.y, drawnR * 0.8);
    if (sl) drawStatusBody(ctx, se, sl, world.anim, sprite);
    ctx.restore();
    const popKey = shape ? null : painted ? look : e.kind;
    if (popKey && POP_SHEETS[popKey])
      seenNow.set(e, {
        key: popKey,
        x: drawn ? drawn.x : e.x,
        y: drawn ? drawn.y : e.y,
        height: painted && look ? LOOK_H[look] : (UNIT_H as Record<string, number>)[e.kind],
        faceLeft,
      });
    if (painted && e.native === "gargoyle" && quiet) {
      // Awake: a faint pale glow while the clock silences the towers.
      ctx.fillStyle = `rgba(200,220,255,${0.25 + Math.sin(world.anim * 12) * 0.1})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!painted && e.native) drawNativeMark(ctx, e, world.anim);
    if (painted && e.leader) {
      // A Gosling Line's leader: a little red flag.
      ctx.fillStyle = "#e23b4a";
      ctx.beginPath();
      ctx.moveTo(e.x, e.y - e.r - 14);
      ctx.lineTo(e.x + 8, e.y - e.r - 11);
      ctx.lineTo(e.x, e.y - e.r - 8);
      ctx.closePath();
      ctx.fill();
    }
    if (!sl && e.mittened) {
      // Carrying General Mittens' bonus: a small gold star.
      ctx.fillStyle = "#e6c36a";
      ctx.beginPath();
      const sx = e.x - e.r - 3;
      const sy = e.y - e.r - 2;
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const d = i % 2 ? 2.2 : 5;
        if (i === 0) ctx.moveTo(sx + Math.cos(a) * d, sy + Math.sin(a) * d);
        else ctx.lineTo(sx + Math.cos(a) * d, sy + Math.sin(a) * d);
      }
      ctx.closePath();
      ctx.fill();
    }
    if ((e.grew ?? 0) > 0) {
      // A sprout just grew: a green ring opens out.
      const k = 1 - (e.grew ?? 0) / 0.5;
      ctx.strokeStyle = `rgba(143,220,106,${1 - k})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 4 + k * 18, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Act three marks, while their art loads: a stone ring on a pit, a green dot on a gall, a gold ring on a borrower.
    if (painted) {
      // The art says it.
    } else if (e.pit) {
      ctx.strokeStyle = "rgba(176,168,150,0.95)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 3, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.gall) {
      ctx.fillStyle = "#6fbf4a";
      ctx.beginPath();
      ctx.arc(e.x, e.y - e.r - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.borrower) {
      ctx.strokeStyle = "#e6c36a";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (feedback.status) drawGuard(ctx, e, drawnR);
    if (e.split) {
      ctx.strokeStyle = "rgba(243,226,196,0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(e.x - 8, e.y - 8);
      ctx.lineTo(e.x + 8, e.y + 8);
      ctx.moveTo(e.x + 8, e.y - 8);
      ctx.lineTo(e.x - 8, e.y + 8);
      ctx.stroke();
    }
    if (e.bread) {
      ctx.fillStyle = "rgba(196,132,58,0.88)";
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 4, e.r * 0.95, e.r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f3d7a1";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(e.x - e.r * 0.55, e.y + 2);
      ctx.lineTo(e.x + e.r * 0.55, e.y + 2);
      ctx.stroke();
    } else if (e.raw) {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "rgba(232,181,106,0.95)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (!sl && e.freeze > 0) {
      ctx.fillStyle = "rgba(186,220,232,0.38)";
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!sl && (e.ink ?? 0) > 0) {
      ctx.fillStyle = "rgba(29,38,64,0.85)";
      ctx.beginPath();
      ctx.arc(e.x + e.r * 0.5, e.y - e.r * 0.6, 4, 0, Math.PI * 2);
      ctx.arc(e.x + e.r * 0.5 + 4, e.y - e.r * 0.6 + 3, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!sl && (e.honeyed ?? 0) > 0) {
      // Honeyed Heel: an amber drip on top of the fruit.
      ctx.fillStyle = "rgba(232,176,64,0.9)";
      ctx.beginPath();
      ctx.ellipse(e.x - e.r * 0.3, e.y - e.r * 0.75, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(e.x - e.r * 0.3 + 2, e.y - e.r * 0.75 + 5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!sl && (e.worm ?? 0) > 0) {
      ctx.fillStyle = "#e79ab0";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(e.x - e.r * 0.4 + i * 2.5, e.y + Math.sin(world.anim * 12 + i) * 1.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (sl) {
      drawStatusAbove(ctx, se, sl, world.anim, faceLeft);
      if (feedback.status) {
        const at = drawnSpot(e);
        const pips = pipsToShow(sl.pips, sl.particles.some((p) => p.kind === "flame"));
        if (pips.length) pipRows.push({ x: at.x, y: at.y + drawnR + 7, pips });
      }
    } else drawPips(ctx, e);
    ctx.restore();
  }
  if (pipRows.length) {
    const laid = layPips(pipRows);
    for (const row of laid.rows) drawPipRow(ctx, row.x, row.y, row.pips, laid.r, laid.gap);
  }

  // Gone and killed (not leaked): it pops.
  for (const [e, last] of lastEnemies) if (!seenNow.has(e) && (e as { hp: number }).hp <= 0) popGhosts.push({ ...last, at: world.anim });
  lastEnemies = seenNow;

  for (const t of world.towers) {
    if (t.kind !== "lantern") continue;
    const reach = t.mods.includes("wick") ? 102 : 72;
    const light = ctx.createRadialGradient(t.x, t.y, 8, t.x, t.y, reach);
    light.addColorStop(0, "rgba(255,214,140,0.16)");
    light.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(t.x, t.y, reach, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sold (or spent) towers sink away, their build run backwards. A board cleared all at once just goes.
  const standing = new Set(world.towers);
  const gone = [...lastTowers].filter((t) => !standing.has(t));
  if (gone.length <= 3) for (const t of gone) soldGhosts.push({ t, at: world.anim });
  lastTowers = standing;
  soldGhosts = soldGhosts.filter((g) => world.anim >= g.at && world.anim - g.at < BUILD_TIME);
  for (const { t, at } of soldGhosts)
    drawTower(ctx, t.x, t.y, t.aim, t.kind, t.orange, false, art, world.anim, { since: Infinity, phase: (t.id * 5) % TOWER_ANIM.idle, build: 1 - (world.anim - at) / BUILD_TIME });
  drawPowerUps(ctx, world);
  for (const t of world.towers) {
    if (t.kind === "copycat" && t.copy) {
      // The Copycat draws as what it copies, but plainly a clone: a ghostly blue copy on a turning dashed ring,
      // a flowing blue link from the original, and Memec's eye with a "COPY" tag.
      const src = world.towers.find((o) => o.id === t.copyFrom);
      const pulse = 0.55 + Math.sin(world.anim * 3 + t.id) * 0.2;
      ctx.save();
      if (src) {
        ctx.strokeStyle = `rgba(111,198,239,${0.45 + pulse * 0.3})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = -world.anim * 24;
        ctx.beginPath();
        ctx.moveTo(src.x, src.y);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(111,198,239,${pulse + 0.2})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = world.anim * 12;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 14, 20, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.78;
      ctx.shadowColor = "rgba(111,198,239,0.95)";
      ctx.shadowBlur = 12;
      drawTower(ctx, t.x, t.y, t.copy.aim, t.copy.kind, t.copy.orange, t.id === world.hud.selected, art, world.anim, motionOf(t.copy, world.anim));
      ctx.restore();
      // Memec's eye, and the tag.
      ctx.fillStyle = "rgba(20,12,16,0.9)";
      ctx.beginPath();
      ctx.arc(t.x + 15, t.y - 17, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#6fc6ef";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#6fc6ef";
      ctx.beginPath();
      ctx.ellipse(t.x + 15, t.y - 17, 4.5, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#140e12";
      ctx.beginPath();
      ctx.arc(t.x + 15, t.y - 17, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.font = "bold 8px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(20,12,16,0.85)";
      ctx.fillRect(t.x - 13, t.y + 18, 26, 10);
      ctx.fillStyle = "#6fc6ef";
      ctx.fillText("COPY", t.x, t.y + 23.5);
      ctx.restore();
      continue;
    }
    // Sir Michael's Great tower: a plinth across both its tiles, and the tower drawn half again as big.
    if (t.great) {
      const a = { x: t.c * CELL + CELL / 2, y: t.r * CELL + CELL / 2 };
      const b = { x: t.great.c * CELL + CELL / 2, y: t.great.r * CELL + CELL / 2 };
      drawGreatPlinth(ctx, a.x, a.y, b.x, b.y, world.anim);
      ctx.save();
      ctx.translate(t.x, t.y + 18);
      ctx.scale(1.5, 1.5);
      ctx.translate(-t.x, -(t.y + 18));
      drawTower(ctx, t.x, t.y, t.aim, t.kind, t.orange, false, art, world.anim, motionOf(t, world.anim));
      ctx.restore();
      if (t.id === world.hud.selected) ring(ctx, t.x, t.y);
      continue;
    }
    // The Dragon's Roost: drawn by its stage, egg to Great Dragon.
    if (t.kind === "bombard") {
      const stage = roostStageFor(t.grown ?? 0);
      const img = art[`roost${stage}` as SpriteName];
      const size = 52 + stage * 10;
      const cy = t.y - 4 - stage * 3;
      if (ready(img)) {
        // Its stage's strip (the egg's is "bombard"), base where the still painting's would be; else the painting.
        const h = Math.min(size, size / (img.naturalWidth / img.naturalHeight));
        const key = (stage === 0 ? "bombard" : `roost${stage}`) as TowerKind;
        if (!drawStrip(ctx, key, img, t.x, cy + h / 2, size, size, world.anim, motionOf(t, world.anim))) blitFit(ctx, img, t.x, cy, size, size);
      } else drawRoost(ctx, t.x, t.y, stage, t.aim, world.anim);
      if (t.id === world.hud.selected) ring(ctx, t.x, t.y);
      continue;
    }
    drawTower(ctx, t.x, t.y, t.aim, t.kind, t.orange, t.id === world.hud.selected, art, world.anim, motionOf(t, world.anim));
    // Dr. Samodovol's Study marks: a small gold pip per mark under the tower.
    if (t.studyMarks) {
      for (let i = 0; i < t.studyMarks; i++) {
        ctx.fillStyle = "rgba(230,195,106,0.95)";
        ctx.strokeStyle = "rgba(40,24,12,0.9)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(t.x - (t.studyMarks - 1) * 3.5 + i * 7, t.y + 20, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    // The Archaeological Dig: a find waiting to be chosen.
    if (t.kind === "dig" && world.hud.digFinds > 0) {
      const bob = world.reduced ? 0 : Math.sin(world.anim * 4) * 2;
      ctx.fillStyle = "#e6c36a";
      ctx.beginPath();
      ctx.arc(t.x, t.y - 30 + bob, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#241418";
      ctx.font = "bold 11px serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", t.x, t.y - 29.5 + bob);
    }
    // The Nexus Spire: a ring of pips counting down to the next Lights Out.
    if (t.kind === "spire") {
      const every = t.mods.includes("overtime") ? VAEL_VALUES.overtimeEvery : VAEL_VALUES.lightsOutEvery;
      const left = Math.max(0, Math.min(1, t.cd / every));
      const pips = 10;
      for (let i = 0; i < pips; i++) {
        const a = -Math.PI / 2 + (i / pips) * Math.PI * 2;
        ctx.fillStyle = i / pips < 1 - left ? "rgba(201,166,255,0.95)" : "rgba(80,60,100,0.6)";
        ctx.beginPath();
        ctx.arc(t.x + Math.cos(a) * 22, t.y - 4 + Math.sin(a) * 22, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The Flooded Basement: a tower in the water is half under it and says so.
    if (world.water > 0) drawSoaked(ctx, world, t);
    // The Compact Stacks: a carpet-side tower whose carpet rolled away is dimmed and says so.
    if (t.idle) {
      ctx.save();
      ctx.fillStyle = "rgba(14,10,12,0.55)";
      ctx.beginPath();
      ctx.arc(t.x, t.y, CELL * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "700 10px 'Outfit Variable', Outfit, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#f2a08a";
      ctx.fillText("No carpet", t.x, t.y + CELL * 0.62);
      ctx.restore();
    }
    // The Post: a lit "typing" dot while armed; a speech-bubble shockwave down its straight when it goes off.
    if (t.kind === "pamphlet") {
      if (t.armed !== false) {
        const flick = 0.55 + Math.sin(world.anim * 14 + t.id) * 0.3;
        ctx.fillStyle = `rgba(255,190,90,${flick})`;
        ctx.beginPath();
        ctx.arc(t.x - 9, t.y - 23, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      const leg = boardLegs(world)[t.leg ?? -1];
      if (leg && (t.blast ?? 0) > 0) {
        const k = 1 - (t.blast ?? 0) / 0.3;
        const hx = leg.a.x + (leg.b.x - leg.a.x) * k;
        const hy = leg.a.y + (leg.b.y - leg.a.y) * k;
        ctx.save();
        // The wake: a pale wash down the straight.
        ctx.strokeStyle = `rgba(240,236,255,${0.55 - k * 0.35})`;
        ctx.lineWidth = CELL * 0.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(leg.a.x, leg.a.y);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        // The head: a speech bubble riding the shockwave.
        const bw = 34;
        const bh = 20;
        ctx.globalAlpha = 1 - k * 0.4;
        ctx.fillStyle = "#f6f0ff";
        ctx.strokeStyle = "#2a1c30";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(hx - bw / 2, hy - bh - 14, bw, bh, 7);
        ctx.moveTo(hx - 4, hy - 14);
        ctx.lineTo(hx, hy - 6);
        ctx.lineTo(hx + 4, hy - 14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#2a1c30";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("!!", hx, hy - bh / 2 - 14);
        ctx.restore();
      }
    }
    // Gourd Gate: the portcullis down across the carpet while it holds (it slams in from above).
    if (t.kind === "gourdgate" && (t.gateDown ?? 0) > 0 && t.gate) {
      const drop = Math.max(0, 1 - (t.gateAge ?? 0) / 0.12) * 18;
      if (ready(art.portcullis)) blitFit(ctx, art.portcullis, t.gate.x, t.gate.y - drop, CELL - 4, CELL - 4);
      else {
        ctx.strokeStyle = "#c6a15a";
        ctx.lineWidth = 3;
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath();
          ctx.moveTo(t.gate.x + k * 8, t.gate.y - 20 - drop);
          ctx.lineTo(t.gate.x + k * 8, t.gate.y + 18 - drop);
          ctx.stroke();
        }
      }
    }
    // Lion Blade: a blue-white flare while a rally swing is waiting.
    if (t.bladeRally) {
      const pulse = 0.55 + 0.45 * Math.sin(world.anim * 10);
      const g = ctx.createRadialGradient(t.x, t.y - 12, 2, t.x, t.y - 12, 26);
      g.addColorStop(0, `rgba(220,236,255,${0.75 * pulse})`);
      g.addColorStop(1, "rgba(111,168,239,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 12, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    if (t.kind === "desk" && t.bank) {
      // What the Reserve Desk is holding, on a small gold tag.
      const label = String(t.bank);
      ctx.font = "bold 11px system-ui, sans-serif";
      const w = ctx.measureText(label).width + 10;
      ctx.fillStyle = "rgba(20,12,16,0.85)";
      ctx.fillRect(t.x - w / 2, t.y - 40, w, 15);
      ctx.strokeStyle = "#c6a15a";
      ctx.lineWidth = 1;
      ctx.strokeRect(t.x - w / 2, t.y - 40, w, 15);
      ctx.fillStyle = "#e6c36a";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, t.x, t.y - 32.5);
      ctx.textAlign = "start";
      ctx.textBaseline = "alphabetic";
    }
    if (t.mods.length) {
      ctx.fillStyle = "#e6c36a";
      for (let i = 0; i < t.mods.length; i++) {
        ctx.beginPath();
        ctx.arc(t.x - 5 + i * 10, t.y - 24, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  if (aimed) {
    // Over the whole crowd, so a fruit walking in front never hides it.
    drawAimBrackets(ctx, { ...aimed, ...drawnSpot(aimed) }, aimed.r * 1.25);
    drawAimLine(ctx, world, drawnSpot);
  }

  // A room's lamps falling on the towers near them (drawRoom.ts).
  if (scene) drawRoomOnTowers(ctx, world, scene);

  // Orrery: a faint orbit and the two planets (a Copycat's copy too).
  for (const t of world.towers.map((o) => (o.kind === "copycat" && o.copy ? o.copy : o))) {
    if (t.kind !== "orrery") continue;
    const orbit = t.orbit ?? 80;
    const spin = t.spin ?? world.anim * 2.6;
    ctx.save();
    ctx.setLineDash([3, 6]);
    ctx.strokeStyle = "rgba(230,195,106,0.28)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(t.x, t.y, orbit, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    for (let p = 0; p < CANNON.orreryPlanets; p++) {
      const ang = spin + (p * Math.PI * 2) / CANNON.orreryPlanets;
      const px = t.x + Math.cos(ang) * orbit;
      const py = t.y + Math.sin(ang) * orbit;
      // A short arc behind each planet shows which way it spins.
      ctx.strokeStyle = "rgba(230,195,106,0.45)";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(t.x, t.y, orbit, ang - 0.5, ang);
      ctx.stroke();
      const planet = [art.planetGold, art.planetBlue, art.planetRed][p % 3];
      if (ready(planet)) {
        blit(ctx, planet, px, py, 17);
        continue;
      }
      const g = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, 9);
      g.addColorStop(0, ["#fff2c4", "#cfe6f2", "#f6c6b4"][p % 3]);
      g.addColorStop(1, ["#b07a2a", "#3f7f9f", "#a0402a"][p % 3]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(20,12,8,0.7)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // Trick shots: a curved trail through their recent positions, then the thrown thing.
  for (const f of world.flyers) {
    if (f.trail.length > 1) {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      // Carry: a shot carrying something trails its colour (fire, puddle, frost, ink) instead of its own.
      const carried = f.carry ? CARRY_TRAIL[f.carry] : null;
      for (let i = 1; i < f.trail.length; i++) {
        const a = i / f.trail.length;
        ctx.strokeStyle = carried
          ? `rgba(${carried},${0.75 * a})`
          : f.kind === "plane"
            ? `rgba(246,239,226,${0.6 * a})`
            : f.kind === "quill"
              ? `rgba(40,58,120,${0.8 * a})`
              : f.kind === "globe"
                ? `rgba(120,90,50,${0.35 * a})`
                : f.kind === "sheet"
                  ? `rgba(30,26,48,${0.45 * a})`
                : `rgba(216,184,120,${0.7 * a})`;
        ctx.lineWidth = f.kind === "globe" ? 6 + 6 * a : 2 + 5 * a;
        ctx.beginPath();
        ctx.moveTo(f.trail[i - 1].x, f.trail[i - 1].y);
        ctx.lineTo(f.trail[i].x, f.trail[i].y);
        ctx.stroke();
      }
    }
    if (f.kind === "boomerang" && ready(art.flyBoomerang)) blit(ctx, art.flyBoomerang, f.x, f.y, 28, f.t * 18);
    else if (f.kind === "plane" && ready(art.flyPlane)) blitFit(ctx, art.flyPlane, f.x, f.y, 32, 24, f.heading);
    else if (f.kind === "quill" && ready(art.flyQuill)) blitFit(ctx, art.flyQuill, f.x, f.y, 36, 12, f.heading);
    else if (f.kind === "boomerang") drawBoomerangShape(ctx, f.x, f.y, 13, f.t * 18);
    else if (f.kind === "quill") {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.heading);
      drawQuillShape(ctx, 0, 0, 16);
      ctx.restore();
    } else if (f.kind === "globe") {
      // In the air it rises on an arc with its shadow on the floor; on the carpet it spins as it rolls.
      const h = f.rolling ? 0 : Math.sin(Math.min(1, f.t / CANNON.globeLob) * Math.PI) * 46;
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(f.x, f.y + 10, 12 - h * 0.08, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (ready(art.flyGlobe)) {
        // A plain spin (blitFit would flip it upright every half turn).
        ctx.save();
        ctx.translate(f.x, f.y - h);
        ctx.rotate(f.t * (f.rolling ? 9 : 3));
        ctx.drawImage(art.flyGlobe, -14, -14, 28, 28);
        ctx.restore();
      }
      else drawGlobeShape(ctx, f.x, f.y - h, 13, f.t * (f.rolling ? 9 : 3));
    } else if (f.kind === "sheet" && ready(art.flySheet)) {
      blitFit(ctx, art.flySheet, f.x, f.y, 26, 30);
    } else if (f.kind === "sheet") {
      // A pressed sheet sliding along the carpet, fresh ink lines on it.
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.heading);
      ctx.fillStyle = "#efe2c2";
      ctx.strokeStyle = "#8d6730";
      ctx.lineWidth = 1;
      ctx.fillRect(-11, -14, 22, 28);
      ctx.strokeRect(-11, -14, 22, 28);
      ctx.fillStyle = "#2a2440";
      for (let i = 0; i < 5; i++) ctx.fillRect(-8, -10 + i * 5, i === 4 ? 9 : 16, 1.6);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.heading);
      drawPlaneShape(ctx, 0, 0, 13);
      ctx.restore();
    }
  }

  for (const s of world.shots) {
    if (feedback.mortar && ready(art.shotMortar) && drawLob(ctx, world, s, (x, y, size, rot) => blit(ctx, art.shotMortar!, x, y, size, rot))) continue;
    // A ki blast's painting carries its own trail and glow.
    if (!(s.splashChill && ready(art.ki))) shotTrail(ctx, s.x, s.y, s.tx, s.ty, shotColor(s.element, s.orange));
    if (s.element === "potion" || s.element === "vial") {
      drawShot(ctx, s.x, s.y, s.element, world.anim);
      continue;
    }
    if (s.element === "seed" || s.element === "fly" || s.element === "ink" || s.element === "peel" || s.element === "worm") {
      const look = NEW_SHOT[s.element];
      const img = art[look.sprite];
      if (ready(img)) {
        // Seeds and worms point where they fly; peel spins; the fly wobbles.
        const heading = Math.atan2(s.ty - s.y, s.tx - s.x);
        const rot =
          s.element === "seed" ? heading + Math.PI / 2 : s.element === "worm" ? heading : s.element === "peel" ? world.anim * 14 : s.element === "fly" ? Math.sin(world.anim * 30) * 0.25 : 0;
        blit(ctx, img, s.x, s.y, look.size * 1.3, rot);
      } else drawShot(ctx, s.x, s.y, s.element, world.anim);
      continue;
    }
    // The Dragon's Roost: a ball of blue dragonfire, pointing where it flies.
    if (s.bombard) {
      if (ready(art.flyBombard)) blitFit(ctx, art.flyBombard, s.x, s.y, 44, 24, Math.atan2(s.ty - s.y, s.tx - s.x));
      else {
        const fire = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, 13);
        fire.addColorStop(0, "#e6f4ff");
        fire.addColorStop(0.45, "#6fb6ff");
        fire.addColorStop(1, "rgba(44,79,143,0)");
        ctx.fillStyle = fire;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      continue;
    }
    // Quack-Liber ki blasts: a glowing orange-gold energy ball with a short trail.
    if (s.splashChill) {
      if (ready(art.ki)) blitFit(ctx, art.ki, s.x, s.y, 30, 16, Math.atan2(s.ty - s.y, s.tx - s.x));
      else drawKiBlast(ctx, s.x, s.y, Math.atan2(s.ty - s.y, s.tx - s.x), world.anim + s.id);
      continue;
    }
    const img =
      s.element === "fire"
        ? art.shotFire
        : s.element === "ice"
          ? art.shotIce
          : s.element === "mortar"
            ? art.shotMortar
            : s.orange
              ? art.allyShot
              : art.shot;
    if (ready(img)) blit(ctx, img, s.x, s.y, s.element === "ice" ? 18 : 23);
    else {
      ctx.fillStyle = "#e23b4a";
      ctx.beginPath();
      ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const l of world.lines) {
    if (feedback.calm && calmLine(world, l)) continue;
    ctx.strokeStyle = `rgba(${l.color},${Math.max(0, l.life / l.max)})`;
    ctx.lineWidth = l.width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(l.x2, l.y2);
    ctx.stroke();
  }
  // Foot of the Law: the foot drops onto the carpet, then lifts away.
  for (const st of world.stomps) {
    const k = 1 - st.life / st.max;
    const drop = k < 0.35 ? (1 - k / 0.35) * 46 : 0;
    const fade = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(st.x, st.y + 8, 30 * (0.6 + 0.4 * Math.min(1, k / 0.35)), 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Landed on honey: amber drips run off the sole as it lifts.
    if (st.honey) {
      ctx.fillStyle = "rgba(232,184,74,0.9)";
      for (let i = 0; i < 6; i++) {
        const dx = (i - 2.5) * 9;
        const len = 6 + ((i * 7) % 5) * 2 + k * 14;
        ctx.beginPath();
        ctx.ellipse(st.x + dx, st.y + 4 + len / 2, 2.6, len / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (ready(art.flyStomp)) {
      // The painted foot: its sole sits about a fifth of the way up from the bottom, so lift the centre to land it on the spot.
      blitFit(ctx, art.flyStomp, st.x, st.y - drop - 26, 104, 90);
    } else {
      ctx.translate(st.x, st.y - drop);
      drawFootShape(ctx, 1.9);
    }
    ctx.restore();
  }
  for (const r of world.rings) {
    if (feedback.calm && calmRing(ctx, world, r)) continue;
    const k = 1 - r.life / r.max;
    if (r.fill) {
      // Splash area: grows fast to its true radius, then fades.
      const grow = Math.min(1, k * 4);
      const rad = Math.max(1, r.r * (0.35 + 0.65 * grow));
      const g = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, rad);
      g.addColorStop(0, `rgba(${r.color},${0.42 * (1 - k)})`);
      g.addColorStop(0.8, `rgba(${r.color},${0.3 * (1 - k)})`);
      g.addColorStop(1, `rgba(${r.color},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(${r.color},${(1 - k) * 0.95})`;
      ctx.lineWidth = 3.5 * (1 - k) + 1.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    ctx.strokeStyle = `rgba(${r.color},${(1 - k) * 0.8})`;
    ctx.lineWidth = 3 * (1 - k) + 1;
    ctx.beginPath();
    ctx.arc(r.x, r.y, Math.max(1, r.r * (0.25 + 0.75 * k)), 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const spark of world.sparks) {
    ctx.strokeStyle = `rgba(230,195,106,${Math.min(1, spark.life * 6)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(spark.x, spark.y);
    ctx.lineTo(spark.x2, spark.y2);
    ctx.stroke();
  }

  for (const b of world.brawls) drawBrawl(ctx, b, world.anim);

  if (feedback.impact) drawImpacts(ctx, world, drawnSpot);

  for (const b of world.bits) {
    if (plainFleck(b.color) || (feedback.calm && calmFleck(world, b))) continue;
    ctx.globalAlpha = Math.max(0, b.life / b.max);
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.s / 2 + 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.font = "600 13px 'Outfit Variable', Outfit, sans-serif";
  ctx.textAlign = "center";
  for (const f of world.floaters) {
    if (feedback.calm && calmText(world, f)) continue;
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.fillStyle = f.color;
    if (f.size) {
      // A big one (a HONK!): its own size, with a dark edge so it reads over anything.
      ctx.save();
      ctx.font = "800 " + f.size + "px 'Outfit Variable', Outfit, sans-serif";
      ctx.strokeStyle = "rgba(20,14,18,0.85)";
      ctx.lineWidth = 3;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    } else ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }

  if (feedback.calm) calmNumbers(ctx, world, drawnSpot);

  if (feedback.upgrade) drawUpgrades(ctx, world);

  // Vaelithra's Lights Out: the board goes dark for a quarter of a second.
  if ((world.lightsOut ?? 0) > 0) {
    ctx.fillStyle = `rgba(6,2,12,${Math.min(0.6, (world.lightsOut ?? 0) * 2.4)})`;
    ctx.fillRect(0, 0, world.w, world.h);
  }
  const vig = ctx.createRadialGradient(world.w / 2, world.h / 2, world.w * 0.22, world.w / 2, world.h / 2, world.w * 0.72);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(8,4,6,0.42)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, world.w, world.h);

  ctx.restore();
}

let darkLayer: HTMLCanvasElement | null = null;

/** The Archive: dim the room, with light around lamps, cannons and the door. */
function drawDark(ctx: CanvasRenderingContext2D, world: World) {
  if (typeof document === "undefined") return;
  darkLayer ??= document.createElement("canvas");
  const layer = darkLayer;
  if (layer.width !== world.w || layer.height !== world.h) {
    layer.width = world.w;
    layer.height = world.h;
  }
  const d = layer.getContext("2d");
  if (!d) return;
  d.globalCompositeOperation = "source-over";
  d.clearRect(0, 0, world.w, world.h);
  d.fillStyle = "rgba(4,3,10,0.62)";
  d.fillRect(0, 0, world.w, world.h);
  d.globalCompositeOperation = "destination-out";
  const hole = (x: number, y: number, r: number, a: number) => {
    const g = d.createRadialGradient(x, y, r * 0.4, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    d.fillStyle = g;
    d.beginPath();
    d.arc(x, y, r, 0, Math.PI * 2);
    d.fill();
  };
  for (const t of world.towers) {
    if (t.kind === "lantern") hole(t.x, t.y, (t.mods.includes("wick") ? 102 : 72) + 18, 0.95);
    else hole(t.x, t.y, 30, 0.45);
  }
  const end = world.points[world.points.length - 1];
  hole(end.x, end.y, 66, 0.7);
  ctx.drawImage(layer, 0, 0);
}

/**
 * Status pips under a fruit: one chip per affliction, its colour and stack count (amber stings, green poison,
 * orange fire, pink worm, pale blue frost), most stacks first, four at most. Three frost also tints it pale blue.
 */
function drawPips(ctx: CanvasRenderingContext2D, e: World["enemies"][number]) {
  const frost = Math.floor(e.frost ?? 0);
  if (frost >= 3) {
    ctx.save();
    ctx.fillStyle = "rgba(190,226,245,0.28)";
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const chips: Array<{ color: string; n: number }> = [];
  if ((e.sting ?? 0) > 0) chips.push({ color: "#f2b632", n: e.sting ?? 0 });
  if ((e.poison ?? 0) > 0) chips.push({ color: "#7fd14a", n: e.poison ?? 0 });
  if ((e.burnT ?? 0) > 0 || e.flamed) chips.push({ color: "#ff8a3a", n: 1 });
  if ((e.worm ?? 0) > 0) chips.push({ color: "#e79ab0", n: 1 });
  if (frost > 0) chips.push({ color: "#bfe3f5", n: frost });
  if (!chips.length) return;
  chips.sort((p, q) => q.n - p.n);
  const shown = chips.slice(0, 4);
  const w = 11;
  const x0 = e.x - (shown.length * w) / 2;
  const y = e.y + e.r + 6;
  ctx.save();
  ctx.font = "bold 7px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  shown.forEach((c, i) => {
    const x = x0 + i * w + w / 2;
    ctx.fillStyle = "rgba(20,14,18,0.8)";
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    if (c.n > 1) {
      ctx.fillStyle = "#1a1014";
      ctx.fillText(String(c.n), x, y + 0.5);
    }
  });
  ctx.restore();
}

/** Whether this board's carpet draws as one rounded band ("path") rather than square tiles. */
const isBand = (world: World) => BOARDS[world.hud.map].carpet === "path";

/**
 * Trace a centre line through `pts`, rounding each turn with radius `round` (0: sharp). With `lead`/`tail`
 * it starts that far before the first point and ends that far past the last, along the end stretches.
 */
function traceLine(ctx: CanvasRenderingContext2D, pts: Array<{ x: number; y: number }>, round: number, lead = 0, tail = 0) {
  if (pts.length < 2) return;
  const a = pts[0];
  const a1 = pts[1];
  const la = Math.hypot(a1.x - a.x, a1.y - a.y) || 1;
  ctx.moveTo(a.x - ((a1.x - a.x) / la) * lead, a.y - ((a1.y - a.y) / la) * lead);
  for (let k = 1; k < pts.length - 1; k++) {
    if (round > 0) ctx.arcTo(pts[k].x, pts[k].y, pts[k + 1].x, pts[k + 1].y, round);
    else ctx.lineTo(pts[k].x, pts[k].y);
  }
  const z = pts[pts.length - 1];
  const z0 = pts[pts.length - 2];
  const lz = Math.hypot(z.x - z0.x, z.y - z0.y) || 1;
  ctx.lineTo(z.x + ((z.x - z0.x) / lz) * tail, z.y + ((z.y - z0.y) / lz) * tail);
}

/**
 * The outline of a "path" carpet as a fillable shape (for clipping): each stretch is a tile-wide strip,
 * trimmed where its turns begin, and each turn is a pie slice (inner radius 0, outer a full tile).
 */
const bandCache = new WeakMap<object, Path2D>();
function bandShape(points: Array<{ x: number; y: number }>) {
  const hit = bandCache.get(points);
  if (hit) return hit;
  const shape = new Path2D();
  const R = CELL / 2;
  const n = points.length;
  const trim = new Array(n).fill(0);
  for (let k = 1; k < n - 1; k++) {
    const a = points[k - 1];
    const p = points[k];
    const b = points[k + 1];
    const la = Math.hypot(p.x - a.x, p.y - a.y) || 1;
    const lb = Math.hypot(b.x - p.x, b.y - p.y) || 1;
    const inX = (p.x - a.x) / la;
    const inY = (p.y - a.y) / la;
    const outX = (b.x - p.x) / lb;
    const outY = (b.y - p.y) / lb;
    const turn = Math.acos(Math.max(-1, Math.min(1, inX * outX + inY * outY)));
    if (turn < 1e-3) continue;
    const t = R * Math.tan(turn / 2);
    trim[k] = t;
    const side = inX * outY - inY * outX > 0 ? 1 : -1;
    const cx = p.x - inX * t - inY * side * R;
    const cy = p.y - inY * t + inX * side * R;
    const start = Math.atan2(-(inX * side), inY * side);
    const end = start + side * turn;
    shape.moveTo(cx, cy);
    shape.arc(cx, cy, CELL, Math.min(start, end), Math.max(start, end));
    shape.closePath();
  }
  for (let i = 0; i < n - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const dx = (b.x - a.x) / len;
    const dy = (b.y - a.y) / len;
    const s0 = i === 0 ? -CELL * 1.5 : trim[i];
    const s1 = i === n - 2 ? -CELL / 2 : trim[i + 1];
    const ax = a.x + dx * s0;
    const ay = a.y + dy * s0;
    const bx = b.x - dx * s1;
    const by = b.y - dy * s1;
    const nx = -dy * R;
    const ny = dx * R;
    shape.moveTo(ax - nx, ay - ny);
    shape.lineTo(bx - nx, by - ny);
    shape.lineTo(bx + nx, by + ny);
    shape.lineTo(ax + nx, ay + ny);
    shape.closePath();
  }
  bandCache.set(points, shape);
  return shape;
}

/**
 * A "path" carpet: one band a tile wide along the points, from a tile before the first to the door, with
 * each turn rounded (centre radius half a tile, so the outside edge sweeps a full tile). A thin gold rule
 * runs along both edges with a slight shadow inside it, like the corner tile's border; the room's dye (or
 * the Bindery colour) is clipped to the same band.
 */
function drawBand(ctx: CanvasRenderingContext2D, world: World, art: Partial<Record<SpriteName, HTMLImageElement>>) {
  const path = () => {
    ctx.beginPath();
    traceLine(ctx, world.points, CELL / 2, CELL * 1.5, CELL / 2);
  };
  ctx.save();
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  path();
  const fabric = ready(art.carpetPath) ? art.carpetPath : ready(art.carpet) ? art.carpet : null;
  const pattern = fabric ? tilePattern(ctx, fabric) : null;
  ctx.strokeStyle = "rgba(230,195,106,0.9)";
  ctx.lineWidth = CELL;
  ctx.stroke();
  ctx.strokeStyle = "rgba(40,12,16,0.45)";
  ctx.lineWidth = CELL - 4;
  ctx.stroke();
  if (pattern) {
    ctx.strokeStyle = pattern;
    ctx.lineWidth = CELL - 6;
    ctx.stroke();
  } else {
    // Art not loaded yet: the same two reds as the tiled fallback.
    ctx.strokeStyle = "#6a2a32";
    ctx.lineWidth = CELL - 6;
    ctx.stroke();
    ctx.strokeStyle = "#8d3a42";
    ctx.lineWidth = 22;
    ctx.stroke();
  }
  const chosen = world.hud.cosmetics?.carpet ?? "crimson";
  const dye = CARPET_DYE[chosen] ?? ROOM_LOOK[lookOf(world)]?.carpet;
  if (dye && pattern) {
    ctx.globalCompositeOperation = chosen === "black" ? "color" : "hue";
    ctx.strokeStyle = dye;
    ctx.lineWidth = CELL - 4;
    ctx.stroke();
    if (chosen === "black") {
      ctx.globalCompositeOperation = "multiply";
      ctx.strokeStyle = "rgba(90,90,100,1)";
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCarpet(
  ctx: CanvasRenderingContext2D,
  world: World,
  art: Partial<Record<SpriteName, HTMLImageElement>>,
) {
  // A door that isn't open yet (the Rotunda's back stairs) has no carpet down: its tiles aren't drawn.
  const closed = new Set(world.doors.filter((d) => !d.open).flatMap((d) => [...d.cells]));
  const cells = [...world.pathCells].filter((k) => !closed.has(k));
  const drawn = new Set(cells);
  const entries = entryTiles(world);
  if (BOARDS[world.hud.map].carpet === "path") drawBand(ctx, world, art);
  else {
  if (ready(art.carpet)) {
    const pattern = tilePattern(ctx, art.carpet);
    if (pattern) {
      ctx.fillStyle = pattern;
      for (const key of cells) {
        const [c, r] = key.split(",").map(Number);
        ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
      }
      for (const t of entries) ctx.fillRect(t.x, t.y, CELL, CELL);
    }
  } else {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#6a2a32";
    ctx.lineWidth = 36;
    ctx.beginPath();
    // Every open piece of carpet (a board with doors has several), each from a tile outside its entrance.
    const pieces = world.doors.length ? world.segments : [world.points];
    for (const pts of pieces) {
      const m = world.doors.length && pts[1] ? { dx: Math.sign(pts[1].x - pts[0].x), dy: Math.sign(pts[1].y - pts[0].y) } : { dx: 1, dy: 0 };
      ctx.moveTo(pts[0].x - CELL * m.dx, pts[0].y - CELL * m.dy);
      for (const p of pts) ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.strokeStyle = "#8d3a42";
    ctx.lineWidth = 22;
    ctx.stroke();
  }

  // Corners first, so the dye below covers them too.
  if (ready(art.corner)) {
    for (const turn of world.turns) {
      // A junction where an open door's carpet comes in has no corner piece; a closed door's corners aren't down yet.
      if (turn.door && world.doors.find((d) => d.id === turn.door)?.open) continue;
      if (closed.has(`${turn.c},${turn.r}`)) continue;
      blit(ctx, art.corner, turn.c * CELL + CELL / 2, turn.r * CELL + CELL / 2, CELL, turn.rot);
    }
  }

  // Each room's own carpet colour: the same weave, a different dye.
  // A Bindery carpet colour (a cosmetic) replaces the room's own dye; black needs colour and a darker pass.
  const chosen = world.hud.cosmetics?.carpet ?? "crimson";
  const dye = CARPET_DYE[chosen] ?? ROOM_LOOK[lookOf(world)]?.carpet;
  if (dye) {
    ctx.save();
    ctx.globalCompositeOperation = chosen === "black" ? "color" : "hue";
    ctx.fillStyle = dye;
    for (const key of cells) {
      const [c, r] = key.split(",").map(Number);
      ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
    }
    for (const t of entries) ctx.fillRect(t.x, t.y, CELL, CELL);
    if (chosen === "black") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "rgba(90,90,100,1)";
      for (const key of cells) {
        const [c, r] = key.split(",").map(Number);
        ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
      }
      for (const t of entries) ctx.fillRect(t.x, t.y, CELL, CELL);
    }
    ctx.restore();
  }

  ctx.strokeStyle = "rgba(230,195,106,0.85)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const key of cells) {
    const [c, r] = key.split(",").map(Number);
    const x = c * CELL;
    const y = r * CELL;
    if (!drawn.has(`${c},${r - 1}`)) {
      ctx.moveTo(x, y + 1);
      ctx.lineTo(x + CELL, y + 1);
    }
    if (!drawn.has(`${c},${r + 1}`)) {
      ctx.moveTo(x, y + CELL - 1);
      ctx.lineTo(x + CELL, y + CELL - 1);
    }
    if (!drawn.has(`${c - 1},${r}`)) {
      ctx.moveTo(x + 1, y);
      ctx.lineTo(x + 1, y + CELL);
    }
    if (!drawn.has(`${c + 1},${r}`)) {
      ctx.moveTo(x + CELL - 1, y);
      ctx.lineTo(x + CELL - 1, y + CELL);
    }
  }
  ctx.stroke();
  }
}

/** Where the carpet ends and starts: the exit door (or doors and exits), the chute, and each room's own fixtures. */
function drawCarpetEnds(
  ctx: CanvasRenderingContext2D,
  world: World,
  art: Partial<Record<SpriteName, HTMLImageElement>>,
) {
  const end = world.points[world.points.length - 1];
  if (world.exits.length) {
    // A board with exits: no Stacks door; each exit has its own (with its lamp), and the signpost.
    const breath = 0.18 + Math.sin(world.anim * 2.2) * 0.08;
    ctx.fillStyle = `rgba(160,36,48,${breath})`;
    for (const m of mouths(world)) {
      ctx.beginPath();
      ctx.ellipse(m.x - m.dx * 18, m.y - m.dy * 18, 22, 12, Math.atan2(m.dy, m.dx), 0, Math.PI * 2);
      ctx.fill();
    }
    drawDoors(ctx, world);
    drawExits(ctx, world);
    return;
  }
  const scene = roomScene(world);
  if (!scene?.ownExit) {
    const doorLight = ctx.createRadialGradient(end.x, end.y, 6, end.x, end.y, 78);
    doorLight.addColorStop(0, "rgba(230,195,106,0.22)");
    doorLight.addColorStop(1, "rgba(230,195,106,0)");
    ctx.fillStyle = doorLight;
    ctx.beginPath();
    ctx.arc(end.x, end.y, 78, 0, Math.PI * 2);
    ctx.fill();
  }
  const breath = 0.18 + Math.sin(world.anim * 2.2) * 0.08;
  ctx.fillStyle = `rgba(160,36,48,${breath})`;
  for (const m of mouths(world)) {
    ctx.beginPath();
    ctx.ellipse(m.x - m.dx * 18, m.y - m.dy * 18, 22, 12, Math.atan2(m.dy, m.dx), 0, Math.PI * 2);
    ctx.fill();
  }
  // The room's own exit if it has one (Archive vault, Rare Books door, Annex hatch), else the stacks.
  const ownDoor = ROOM_ART[lookOf(world)]?.door;
  const roomDoor = ownDoor ? art[ownDoor] : undefined;
  if (scene?.ownExit) {
    // Already there, in the room's own layers.
  } else if (ready(roomDoor)) {
    // Wider than the Stacks' door: keep it on the board when the carpet ends at an edge.
    const lit = scene?.exitStep;
    const h = lit?.size ?? 70;
    const half = (h * roomDoor.naturalWidth) / roomDoor.naturalHeight / 2;
    const x = Math.max(half + 2, Math.min(world.w - half - 2, end.x - 2));
    const y = Math.max(h / 2 + 2, end.y - 12);
    if (lit) {
      const foot = y + h / 2 - 3;
      doorHalo(ctx, x, y, h * 1.05, h * 1.05, lit.light, 0.6);
      doorStep(ctx, x, foot, half * 2, lit.step);
      litDoor(ctx, roomDoor, x, y, h);
      for (const s of [-1, 1] as const) bracketLantern(ctx, x + s * (half - 3), y - h * 0.12, s, lit.light);
    } else blit(ctx, roomDoor, x, y, h);
  } else if (ready(art.door)) {
    blit(ctx, art.door, end.x - 2, end.y - 16, 88);
  } else {
    ctx.fillStyle = "#e6c36a";
    roundRect(ctx, end.x - 16, end.y - 22, 32, 44, 4);
    ctx.fill();
    ctx.fillStyle = "#2a1c22";
    ctx.font = "700 11px 'Outfit Variable', Outfit, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("STACKS", end.x, end.y + 4);
  }

  if (world.hud.map === "overflow" && world.points.length >= 2) drawChute(ctx, world, end, getSprites().chuteProp);
  drawDoors(ctx, world);
  drawCompact(ctx, world);
  // The closed wings and the way in, for a Meridian Nexus drawn without its room scene.
  if (!scene) drawMeridian(ctx, world);
}

/**
 * The Compact Stacks: Bookworm Queen cocoons, a brass crank wheel below each bay (greyed once used, "JAMMED" when a
 * bookworm got out), and while the pointer is on a crank in prep, the carpet it would open as a ghost with a note.
 */
function drawCompact(ctx: CanvasRenderingContext2D, world: World) {
  const bays = BOARDS[world.hud.map].bays;
  if (!bays) return;
  const art = getSprites();
  for (const k of world.cocoons) {
    if (ready(art.cocoon)) blitFit(ctx, art.cocoon, k.x, k.y, 26, 26);
    else {
      ctx.save();
      ctx.fillStyle = "#e7dcc0";
      ctx.strokeStyle = "#9a8a66";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(k.x, k.y, 8, 11, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(k.x - 7, k.y + i * 3.5);
        ctx.lineTo(k.x + 7, k.y + i * 3.5 + 1.5);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Its timer: a ring running down.
    ctx.strokeStyle = "rgba(143,192,106,0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(k.x, k.y, 15, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.max(0, k.left)) / 4);
    ctx.stroke();
  }
  const hint = world.crankHint;
  if (hint && world.hud.phase === "prep") {
    // The ghost of the carpet this crank would open.
    ctx.save();
    ctx.strokeStyle = hint.ok ? "rgba(230,195,106,0.55)" : "rgba(200,120,110,0.45)";
    ctx.lineWidth = CELL * 0.55;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    hint.corners.forEach(([c, r], i) => (i ? ctx.lineTo(c * CELL + CELL / 2, r * CELL + CELL / 2) : ctx.moveTo(c * CELL + CELL / 2, r * CELL + CELL / 2)));
    ctx.stroke();
    ctx.restore();
    for (const id of hint.idle) {
      const t = world.towers.find((x) => x.id === id);
      if (!t) continue;
      ctx.strokeStyle = "rgba(226,80,70,0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(t.x, t.y, CELL * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  bays.forEach((b, i) => {
    const x = b.crank[0] * CELL + CELL / 2;
    const y = b.crank[1] * CELL + CELL / 2;
    const jammed = world.hud.jammed.includes(i);
    const used = world.hud.cranked || jammed || world.hud.phase !== "prep";
    const spin = world.crankAnim?.bay === i ? (0.5 - world.crankAnim.left) * 8 : 0;
    ctx.save();
    ctx.globalAlpha = used ? 0.5 : 1;
    if (ready(art.crankWheel)) {
      ctx.translate(x, y);
      ctx.rotate(spin);
      fit(ctx, art.crankWheel, 0, 0, CELL - 4, CELL - 4);
    } else {
      ctx.translate(x, y);
      ctx.rotate(spin);
      ctx.strokeStyle = used ? "#8a8070" : "#d9b25a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, CELL * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * CELL * 0.34, Math.sin(a) * CELL * 0.34);
        ctx.stroke();
      }
      ctx.fillStyle = used ? "#8a8070" : "#e6c36a";
      ctx.beginPath();
      ctx.arc(CELL * 0.34, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Which bay, and its key for anyone with a keyboard (a touch screen shows it once a key is used); a jam says so.
    const key = !coarsePointer() || lastInput() === "key" ? ` ${i ? "]" : "["}` : "";
    ctx.save();
    ctx.font = "700 10px 'Outfit Variable', Outfit, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = jammed ? "#e2645a" : "#efe0bd";
    ctx.fillText(jammed ? "JAMMED" : `Bay ${"AB"[i]}${key}`, x, y + CELL * 0.62);
    ctx.restore();
  });
  if (hint && world.hud.phase === "prep") {
    const b = bays[hint.bay];
    const x = b.crank[0] * CELL + CELL / 2;
    const y = b.crank[1] * CELL - CELL * 0.2;
    const lines = [hint.ok ? `Path ${hint.from} → ${hint.to} tiles` : hint.why];
    if (hint.ok && hint.idle.length) lines.push(`${hint.idle.length} carpet-side tower${hint.idle.length === 1 ? "" : "s"} would go idle`);
    ctx.save();
    ctx.font = "600 12px 'Outfit Variable', Outfit, sans-serif";
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16;
    const h = 8 + lines.length * 16;
    const left = Math.max(4, Math.min(world.w - w - 4, x - w / 2));
    ctx.fillStyle = "rgba(20,14,16,0.92)";
    roundRect(ctx, left, y - h, w, h, 6);
    ctx.fill();
    ctx.strokeStyle = "rgba(198,161,90,0.8)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = "left";
    lines.forEach((l, i) => {
      ctx.fillStyle = i === 1 ? "#f2a08a" : "#efe0bd";
      ctx.fillText(l, left + 8, y - h + 18 + i * 16);
    });
    ctx.restore();
  }
}

/** A Bookworm Gourd by code: a green segmented gourd in little spectacles (the Queen bigger, with a crown). Half hidden in the shelves. */
function drawWormShape(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, hp: number, anim: number, hidden: boolean, queen: boolean, faceLeft: boolean) {
  ctx.save();
  if (hidden) ctx.globalAlpha = 0.45;
  ctx.translate(x, y);
  if (faceLeft) ctx.scale(-1, 1);
  const seg = r * 0.62;
  for (let i = 2; i >= 0; i--) {
    const sx = -i * seg * 0.95;
    const sy = Math.sin(anim * 6 + i) * 1.5;
    ctx.fillStyle = i === 0 ? "#6faa3e" : i === 1 ? "#5d9636" : "#4e8230";
    ctx.strokeStyle = "#2f5420";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(sx, sy, seg, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Spectacles.
  ctx.strokeStyle = "#d9b25a";
  ctx.lineWidth = 1.4;
  for (const ex of [seg * 0.15, seg * 0.6]) {
    ctx.beginPath();
    ctx.arc(ex, -seg * 0.15, seg * 0.24, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#1c1a16";
  for (const ex of [seg * 0.15, seg * 0.6]) {
    ctx.beginPath();
    ctx.arc(ex, -seg * 0.15, seg * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  if (queen) {
    ctx.fillStyle = "#e6c36a";
    ctx.beginPath();
    ctx.moveTo(-seg * 0.4, -seg * 0.85);
    ctx.lineTo(-seg * 0.2, -seg * 1.35);
    ctx.lineTo(seg * 0.1, -seg * 0.95);
    ctx.lineTo(seg * 0.4, -seg * 1.35);
    ctx.lineTo(seg * 0.6, -seg * 0.85);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (hp < 1) {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(x - r, y - r - 8, r * 2, 3);
    ctx.fillStyle = "#8fc06a";
    ctx.fillRect(x - r, y - r - 8, r * 2 * Math.max(0, hp), 3);
  }
}

let marbleTile: HTMLCanvasElement | null = null;
/** The Hall of Doors' floor by code: two tones of grey-white marble in a checker, with faint veins. */
function marble(ctx: CanvasRenderingContext2D): CanvasPattern | string {
  if (typeof document === "undefined") return "#8a8784";
  if (!marbleTile) {
    marbleTile = document.createElement("canvas");
    marbleTile.width = CELL * 2;
    marbleTile.height = CELL * 2;
    const g = marbleTile.getContext("2d");
    if (g) {
      for (let r = 0; r < 2; r++)
        for (let c = 0; c < 2; c++) {
          g.fillStyle = (r + c) % 2 ? "#6f6b67" : "#a9a49c";
          g.fillRect(c * CELL, r * CELL, CELL, CELL);
        }
      g.strokeStyle = "rgba(255,255,255,0.12)";
      g.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        const y = (i * CELL) / 3 + 4;
        g.moveTo(0, y);
        g.bezierCurveTo(CELL * 0.6, y + 10, CELL * 1.2, y - 8, CELL * 2, y + 6);
        g.stroke();
      }
      g.strokeStyle = "rgba(20,16,14,0.35)";
      g.strokeRect(0.5, 0.5, CELL * 2 - 1, CELL * 2 - 1);
      g.beginPath();
      g.moveTo(CELL, 0);
      g.lineTo(CELL, CELL * 2);
      g.moveTo(0, CELL);
      g.lineTo(CELL * 2, CELL);
      g.stroke();
    }
  }
  return ctx.createPattern(marbleTile, "repeat") ?? "#8a8784";
}

/**
 * A board with exits (the Hall of Doors): each exit's door at the board's edge (a green leather door for the
 * Reading Room, a swinging steel one for the Kitchens, an iron-banded one with a chain for the Restricted
 * Section), a lamp lit for the exit the next fruit take, the shut exit dimmed with a CLOSED sign, and the
 * signpost where the exits start, its arms pointing down each branch.
 */
function drawExits(ctx: CanvasRenderingContext2D, world: World) {
  const art = getSprites();
  const board = BOARDS[world.hud.map];
  const shut = world.hud.shutExit;
  const own = { reading: art.doorReading, kitchens: art.doorKitchens, restricted: art.doorRestricted };
  for (const x of world.exits) {
    const seg = x.seg;
    const end = seg[seg.length - 1];
    const prev = seg[seg.length - 2] ?? end;
    const len = Math.hypot(end.x - prev.x, end.y - prev.y) || 1;
    const dx = (end.x - prev.x) / len;
    const dy = (end.y - prev.y) / len;
    const color = EXIT_COLOR[x.id];
    ctx.save();
    if (shut === x.id) {
      // Its carpet dims while it's shut.
      ctx.fillStyle = "rgba(8,6,10,0.5)";
      for (const k of x.cells) {
        const [c, r] = k.split(",").map(Number);
        ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
      }
    }
    // The door sits on the edge, a little inside the board.
    const dxp = Math.max(18, Math.min(world.w - 18, end.x - dx * 6));
    const dyp = Math.max(22, Math.min(world.h - 22, end.y - dy * 6));
    const img = own[x.id];
    if (ready(img)) blitFit(ctx, img, dxp, dyp, 40, 50);
    else {
      ctx.translate(dxp, dyp);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(-15, -19, 32, 42);
      if (x.id === "reading") {
        ctx.fillStyle = "#2f6b3d";
        roundRect(ctx, -15, -21, 30, 42, 6);
        ctx.fill();
        ctx.fillStyle = "#d9b25a";
        for (let i = 0; i < 4; i++) for (const sx of [-11, 11]) ctx.fillRect(sx - 1, -16 + i * 10, 2, 2);
        ctx.beginPath();
        ctx.arc(9, 2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (x.id === "kitchens") {
        ctx.fillStyle = "#8d969f";
        ctx.fillRect(-15, -21, 30, 42);
        ctx.strokeStyle = "#5b636b";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -21);
        ctx.lineTo(0, 21);
        ctx.stroke();
        ctx.fillStyle = "#cfe3ef";
        for (const sx of [-7, 7]) {
          ctx.beginPath();
          ctx.arc(sx, -8, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = "#3b2a26";
        roundRect(ctx, -15, -21, 30, 42, 3);
        ctx.fill();
        ctx.fillStyle = "#6b6460";
        for (const by of [-13, 0, 13]) ctx.fillRect(-15, by - 2, 30, 4);
        ctx.strokeStyle = "#a8a29c";
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(-13, -16);
        ctx.lineTo(13, 14);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(-15, -21, 30, 42);
    }
    ctx.restore();
    // The lamp beside the door, lit for the exit the next fruit take.
    const lx = dxp + (Math.abs(dy) > 0.5 ? 22 : 0);
    const ly = dyp + (Math.abs(dx) > 0.5 ? -26 : 0);
    ctx.save();
    if (x.lit && shut !== x.id) {
      const pulse = 0.55 + Math.sin(world.anim * 5) * 0.2;
      const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 24);
      glow.addColorStop(0, hexA(color, pulse));
      glow.addColorStop(1, hexA(color, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = x.lit && shut !== x.id ? color : "#3a2c22";
    ctx.strokeStyle = "#c6a15a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(lx, ly, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (shut === x.id) {
      // CLOSED: a hanging card over the door.
      if (ready(art.closedSign)) blitFit(ctx, art.closedSign, dxp, dyp, 46, 30);
      else {
        ctx.save();
        ctx.translate(dxp, dyp);
        ctx.rotate(-0.12);
        ctx.fillStyle = "#efe0bd";
        roundRect(ctx, -22, -9, 44, 18, 3);
        ctx.fill();
        ctx.strokeStyle = "#7a1f22";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = "#9a1f24";
        ctx.font = "800 10px 'Outfit Variable', Outfit, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("CLOSED", 0, 1);
        ctx.restore();
      }
    }
  }
  const sign = board.signpost;
  if (!sign) return;
  const sx = sign[0] * CELL + CELL / 2;
  const sy = sign[1] * CELL + CELL / 2;
  ctx.save();
  // Between waves it can be turned: a soft ring says so.
  if (world.hud.phase === "prep") {
    ctx.strokeStyle = `rgba(230,195,106,${0.35 + Math.sin(world.anim * 3) * 0.2})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, CELL * 0.48, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(sx + 2, sy + 6, CELL * 0.3, CELL * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  if (ready(art.signpost)) blitFit(ctx, art.signpost, sx, sy - 6, CELL * 1.05, CELL * 1.05);
  else {
    // Three arms, each pointing down its exit's carpet; the shut one hangs dark.
    for (const x of world.exits) {
      const to = x.seg[1] ?? x.seg[0];
      const a = Math.atan2(to.y - sy, to.x - sx);
      ctx.save();
      ctx.translate(sx, sy - 8);
      ctx.rotate(a);
      ctx.fillStyle = shut === x.id ? "#3a2c22" : EXIT_COLOR[x.id];
      ctx.strokeStyle = "#2a1c16";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(2, -4);
      ctx.lineTo(17, -4);
      ctx.lineTo(22, 0);
      ctx.lineTo(17, 4);
      ctx.lineTo(2, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "#c6a15a";
    ctx.fillRect(sx - 2, sy - 16, 4, 22);
    ctx.beginPath();
    ctx.arc(sx, sy - 17, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** "#rrggbb" with an alpha, as rgba(). */
function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Where fruit walk in: each open door's start (a board with doors), else the carpet's, with the way in. */
function mouths(world: World) {
  const starts = world.doors.length ? world.doors.filter((d) => d.open).map((d) => d.seg) : [world.points];
  return starts.map((s) => {
    const a = s[0];
    const b = s[1] ?? { x: a.x + 1, y: a.y };
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    // One-door boards always come in from the left (the old look, exactly).
    return world.doors.length ? { x: a.x, y: a.y, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len } : { x: a.x, y: a.y, dx: 1, dy: 0 };
  });
}
/** The carpet tile drawn just outside each entrance (top-left corners). */
function entryTiles(world: World) {
  return mouths(world).map((m) => ({ x: m.x - m.dx * CELL - CELL / 2, y: m.y - m.dy * CELL - CELL / 2 }));
}

/**
 * A board with doors (the Rotunda): a brass compass inlaid in the carpet where the carpets meet, the round desk on
 * the floor beside it, a brass lamp by each door (lit for the door the next fruit use), and a door that isn't open
 * yet boarded up with its carpet still rolled.
 */
/** A flat brass compass rose inlaid in the carpet: four points, a ring, worn gold. Nothing stands on it. */
function drawCompass(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const r = CELL * 0.38;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = "rgba(230,195,106,0.75)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  for (let k = 0; k < 8; k++) {
    const long = k % 2 === 0;
    const a = (k * Math.PI) / 4 - Math.PI / 2;
    const tip = long ? r * 0.95 : r * 0.6;
    const side = long ? r * 0.16 : r * 0.12;
    ctx.fillStyle = long ? (k === 0 ? "#f3d68a" : "#d4b06a") : "#9c7a3c";
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * tip, Math.sin(a) * tip);
    ctx.lineTo(Math.cos(a + Math.PI / 2) * side, Math.sin(a + Math.PI / 2) * side);
    ctx.lineTo(Math.cos(a - Math.PI / 2) * side, Math.sin(a - Math.PI / 2) * side);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#f3d68a";
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDoors(ctx: CanvasRenderingContext2D, world: World) {
  if (!world.doors.length) return;
  const art = getSprites();
  const compass = BOARDS[world.hud.map].compass;
  if (compass) drawCompass(ctx, compass[0] * CELL + CELL / 2, compass[1] * CELL + CELL / 2);
  const desk = BOARDS[world.hud.map].desk;
  if (desk && ready(art.rotundaDesk)) {
    const x = desk[0] * CELL + CELL / 2;
    const y = desk[1] * CELL + CELL / 2;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 8, CELL * 0.42, CELL * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    blitFit(ctx, art.rotundaDesk!, x, y - 2, CELL * 1.05, CELL * 1.05);
    ctx.restore();
  } else if (desk) {
    const x = desk[0] * CELL + CELL / 2;
    const y = desk[1] * CELL + CELL / 2;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 4, CELL * 0.4, CELL * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    const wood = ctx.createRadialGradient(x - 6, y - 6, 2, x, y, CELL * 0.4);
    wood.addColorStop(0, "#8a5a34");
    wood.addColorStop(1, "#4e2e18");
    ctx.fillStyle = wood;
    ctx.beginPath();
    ctx.arc(x, y, CELL * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(230,195,106,0.8)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // An open ledger and a candle on top.
    ctx.fillStyle = "#efe0bd";
    ctx.fillRect(x - 9, y - 5, 8, 10);
    ctx.fillRect(x + 1, y - 5, 8, 10);
    ctx.fillStyle = "#f6d27a";
    ctx.beginPath();
    ctx.arc(x + 9, y - 9, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  world.doors.forEach((d, i) => {
    const s = d.seg;
    const a = s[0];
    const b = s[1] ?? a;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const dx = (b.x - a.x) / len;
    const dy = (b.y - a.y) / len;
    // The lamp sits beside the carpet, just inside the room.
    const lx = a.x + dx * CELL * 0.1 - dy * CELL * 0.62;
    const ly = a.y + dy * CELL * 0.1 + dx * CELL * 0.62;
    ctx.save();
    if (d.open && d.lit) {
      const pulse = 0.55 + Math.sin(world.anim * 5) * 0.2;
      const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 26);
      glow.addColorStop(0, `rgba(255,214,120,${pulse})`);
      glow.addColorStop(1, "rgba(255,214,120,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    if (ready(art.doorLamp)) {
      // The painted lamp is unlit: a closed door's sits in shadow, the next door's glows (above) and gets a warm core.
      ctx.globalAlpha = d.open ? 1 : 0.55;
      blitFit(ctx, art.doorLamp!, lx, ly, 20, 24);
      ctx.globalAlpha = 1;
      if (d.open && d.lit) {
        ctx.fillStyle = "rgba(255,227,154,0.75)";
        ctx.beginPath();
        ctx.arc(lx - 2, ly + 1, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = "#6e4f22";
      ctx.fillRect(lx - 1.5, ly + 3, 3, 8);
      ctx.fillStyle = d.open && d.lit ? "#ffe39a" : d.open ? "#9a7a44" : "#3a2c22";
      ctx.strokeStyle = "#c6a15a";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(lx, ly, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (!d.open && ready(art.boardedStairs)) {
      // Its carpet isn't down yet: a faint chalk line where it will run, and the boarded-up stairs in the doorway.
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = "rgba(230,195,106,0.22)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      traceLine(ctx, world.routes[i].slice(0, s.length), 0);
      ctx.stroke();
      ctx.setLineDash([]);
      blitFit(ctx, art.boardedStairs!, a.x, a.y - 2, CELL * 0.95, CELL * 0.95);
    } else if (!d.open) {
      // Its carpet isn't down yet: a faint chalk line where it will run, and planks across the doorway.
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = "rgba(230,195,106,0.22)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      traceLine(ctx, world.routes[i].slice(0, s.length), 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.translate(a.x, a.y);
      ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2);
      for (const [off, tilt] of [[-8, 0.25], [8, -0.2]] as const) {
        ctx.save();
        ctx.translate(0, off);
        ctx.rotate(tilt);
        ctx.fillStyle = "#7a5230";
        ctx.fillRect(-CELL * 0.48, -5, CELL * 0.96, 10);
        ctx.strokeStyle = "#3e2614";
        ctx.lineWidth = 1;
        ctx.strokeRect(-CELL * 0.48, -5, CELL * 0.96, 10);
        ctx.fillStyle = "#c9b48a";
        ctx.fillRect(-CELL * 0.4, -1.5, 3, 3);
        ctx.fillRect(CELL * 0.4 - 3, -1.5, 3, 3);
        ctx.restore();
      }
    }
    ctx.restore();
  });
}

/**
 * The Overflow's returns chute: fruit marked `chute` come in past the end of the carpet and walk it
 * backwards. A "CHUTE" plate by the door and chevrons pointing back toward the entrance show where.
 * They glow and move while the current or next wave uses the chute, and sit dim otherwise.
 */
function drawChute(ctx: CanvasRenderingContext2D, world: World, end: { x: number; y: number }, prop?: HTMLImageElement) {
  const prev = world.points[world.points.length - 2];
  const len = Math.hypot(end.x - prev.x, end.y - prev.y) || 1;
  // Unit vector pointing back along the carpet, the way chute fruit walk.
  const bx = (prev.x - end.x) / len;
  const by = (prev.y - end.y) / len;
  const active = world.hud.chuteWave;
  const pulse = active ? 0.55 + Math.sin(world.anim * 4) * 0.35 : 0;

  ctx.save();
  if (active) {
    const glow = ctx.createRadialGradient(end.x, end.y, 4, end.x, end.y, 70);
    glow.addColorStop(0, `rgba(111,198,239,${0.35 * pulse + 0.1})`);
    glow.addColorStop(1, "rgba(111,198,239,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(end.x, end.y, 70, 0, Math.PI * 2);
    ctx.fill();
  }

  // Chevrons on the last stretch of carpet, drifting back toward the entrance when active.
  const drift = active ? (world.anim * 0.9) % 1 : 0;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 0; i < 3; i++) {
    const along = CELL * (0.55 + (i + drift) * 0.55);
    const cx = end.x + bx * along;
    const cy = end.y + by * along;
    const fade = active ? 0.9 - ((i + drift) / 3) * 0.6 : 0.28;
    ctx.strokeStyle = active ? `rgba(111,198,239,${fade})` : `rgba(230,195,106,${fade})`;
    // The point of the chevron leads in the walking direction (b); the arms trail behind.
    const px = -by;
    const py = bx;
    ctx.beginPath();
    ctx.moveTo(cx - bx * 6 + px * 8, cy - by * 6 + py * 8);
    ctx.lineTo(cx + bx * 4, cy + by * 4);
    ctx.lineTo(cx - bx * 6 - px * 8, cy - by * 6 - py * 8);
    ctx.stroke();
  }

  // The returns chute beside the door (painted when the art is loaded, a "CHUTE" plate otherwise), kept inside the board.
  if (ready(prop)) {
    // Up and back from the door (along the carpet), so it never covers the door itself.
    const size = 50;
    const side = end.y - CELL * 1.05 - size / 2 >= 2 ? -1 : 1;
    const x = Math.max(size / 2 + 2, Math.min(world.w - size / 2 - 2, end.x + bx * CELL * 1.1));
    const y = end.y + side * CELL * 1.05;
    if (active) {
      const halo = ctx.createRadialGradient(x, y, 6, x, y, size * 0.8);
      halo.addColorStop(0, `rgba(111,198,239,${0.3 + pulse * 0.3})`);
      halo.addColorStop(1, "rgba(111,198,239,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = active ? 1 : 0.85;
    blitFit(ctx, prop, x, y, size, size);
    ctx.restore();
    return;
  }
  const w = 50;
  const h = 16;
  const side = end.y - CELL * 0.85 - h / 2 >= 2 ? -1 : 1;
  const x = Math.max(w / 2 + 2, Math.min(world.w - w / 2 - 2, end.x - 4));
  const y = end.y + side * CELL * 0.85;
  ctx.fillStyle = "rgba(20,16,18,0.9)";
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 4);
  ctx.fill();
  ctx.strokeStyle = active ? `rgba(111,198,239,${0.6 + pulse * 0.4})` : "rgba(230,195,106,0.7)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 4);
  ctx.stroke();
  ctx.fillStyle = active ? "#bfe6f7" : "#e6c36a";
  ctx.font = "700 10px 'Outfit Variable', Outfit, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("CHUTE", x, y + 0.5);
  ctx.restore();
}

/**
 * Belts, stairs and growth beds, drawn over the carpet so a fast or healing stretch never looks
 * like plain carpet: belts are dark rubber with amber chevrons that run the carpet's way, stairs are
 * treads (blue going up and slow, orange coming down and fast), beds are soil with green shoots.
 */
function drawFloors(ctx: CanvasRenderingContext2D, world: World, art: Partial<Record<SpriteName, HTMLImageElement>>) {
  if (!world.floors.size) return;
  const { tileBelt, tileStairs, tileBed } = art;
  ctx.save();
  for (const [key, tile] of world.floors) {
    const [c, r] = key.split(",").map(Number);
    const x = c * CELL;
    const y = r * CELL;
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;
    const ang = Math.atan2(tile.dr, tile.dc);
    if (tile.kind === "bed" && ready(tileBed)) {
      ctx.drawImage(tileBed, x + 1, y + 1, CELL - 2, CELL - 2);
      const glow = 0.06 + 0.06 * Math.sin(world.anim * 2.4 + c + r);
      ctx.fillStyle = `rgba(143,220,106,${glow})`;
      ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
      continue;
    }
    if (tile.kind === "bed") {
      ctx.fillStyle = "rgba(52,34,20,0.82)";
      ctx.fillRect(x + 4, y + 4, CELL - 8, CELL - 8);
      ctx.strokeStyle = "rgba(143,220,106,0.75)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 4, y + 4, CELL - 8, CELL - 8);
      // Shoots, swaying a little.
      for (let i = 0; i < 4; i++) {
        const sx = x + 10 + i * 9.5;
        const sway = Math.sin(world.anim * 2 + i + c) * 2;
        ctx.strokeStyle = "#8fdc6a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, y + CELL - 10);
        ctx.quadraticCurveTo(sx + sway, y + CELL - 18, sx + sway * 1.5, y + CELL - 24 - (i % 2) * 5);
        ctx.stroke();
      }
      const glow = 0.12 + 0.08 * Math.sin(world.anim * 2.4 + c + r);
      ctx.fillStyle = `rgba(143,220,106,${glow})`;
      ctx.fillRect(x + 4, y + 4, CELL - 8, CELL - 8);
      continue;
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    if (tile.kind === "belt" && ready(tileBelt)) {
      // The painted belt scrolls the carpet's way: two copies, offset by the shift.
      const h = CELL - 8;
      const w = (h * tileBelt.naturalWidth) / tileBelt.naturalHeight;
      const shift = (world.anim * 26) % w;
      ctx.beginPath();
      ctx.rect(-CELL / 2, -h / 2, CELL, h);
      ctx.clip();
      for (let px = -CELL / 2 - w + shift; px < CELL / 2; px += w) ctx.drawImage(tileBelt, px, -h / 2, w, h);
    } else if (tile.kind !== "belt" && ready(tileStairs)) {
      // Painted low on the left, high on the right: going up reads as is; coming down is mirrored.
      const up = tile.kind === "up";
      if (!up) ctx.scale(-1, 1);
      ctx.drawImage(tileStairs, -CELL / 2 + 1, -CELL / 2 + 3, CELL - 2, CELL - 6);
      ctx.fillStyle = up ? "rgba(90,150,255,0.22)" : "rgba(255,140,50,0.22)";
      ctx.fillRect(-CELL / 2 + 1, -CELL / 2 + 3, CELL - 2, CELL - 6);
      if (!up) ctx.scale(-1, 1);
      ctx.fillStyle = up ? "rgba(140,190,255,0.9)" : "rgba(255,170,80,0.95)";
      ctx.strokeStyle = "rgba(0,0,0,0.6)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-2, -6);
      ctx.lineTo(-2, 6);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    } else if (tile.kind === "belt") {
      ctx.fillStyle = "rgba(28,26,30,0.85)";
      ctx.fillRect(-CELL / 2, -CELL / 2 + 6, CELL, CELL - 12);
      ctx.fillStyle = "rgba(150,150,160,0.5)";
      ctx.fillRect(-CELL / 2, -CELL / 2 + 6, CELL, 2);
      ctx.fillRect(-CELL / 2, CELL / 2 - 8, CELL, 2);
      // Chevrons slide along with the belt.
      const shift = ((world.anim * 40) % 16) - 8;
      ctx.strokeStyle = "rgba(240,180,60,0.9)";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (let k = -2; k <= 1; k++) {
        const px = k * 16 + shift + 4;
        if (px < -CELL / 2 + 4 || px > CELL / 2 - 4) continue;
        ctx.beginPath();
        ctx.moveTo(px - 5, -8);
        ctx.lineTo(px + 2, 0);
        ctx.lineTo(px - 5, 8);
        ctx.stroke();
      }
    } else {
      // Treads across the carpet; going up is slow (blue), coming down is fast (orange).
      const up = tile.kind === "up";
      for (let k = 0; k < 4; k++) {
        const px = -CELL / 2 + 6 + k * 11;
        const shade = up ? 0.18 + k * 0.08 : 0.42 - k * 0.08;
        ctx.fillStyle = `rgba(0,0,0,${shade})`;
        ctx.fillRect(px, -CELL / 2 + 4, 5, CELL - 8);
        ctx.fillStyle = up ? "rgba(140,190,255,0.55)" : "rgba(255,170,80,0.55)";
        ctx.fillRect(px + 5, -CELL / 2 + 4, 1.5, CELL - 8);
      }
      ctx.fillStyle = up ? "rgba(140,190,255,0.85)" : "rgba(255,170,80,0.9)";
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-2, -6);
      ctx.lineTo(-2, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

/** Creeping Squash vines: a leafy green wash over the carpet tile, fading as it withers. */
function drawVines(ctx: CanvasRenderingContext2D, world: World, art: Partial<Record<SpriteName, HTMLImageElement>>) {
  if (!world.vines.size) return;
  const img = art.tileVine;
  ctx.save();
  for (const [key, vine] of world.vines) {
    const [c, r] = key.split(",").map(Number);
    const x = c * CELL;
    const y = r * CELL;
    ctx.globalAlpha = Math.min(1, vine.life / 1);
    if (ready(img)) {
      ctx.drawImage(img, x + 1, y + 1, CELL - 2, CELL - 2);
      continue;
    }
    ctx.fillStyle = "rgba(90,170,70,0.35)";
    ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
    ctx.strokeStyle = "rgba(143,220,106,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + CELL - 8);
    ctx.bezierCurveTo(x + CELL * 0.3, y + 6, x + CELL * 0.6, y + CELL - 4, x + CELL - 4, y + 8);
    ctx.stroke();
    ctx.fillStyle = "rgba(143,220,106,0.9)";
    for (const [lx, ly] of [[0.28, 0.45], [0.55, 0.62], [0.78, 0.3]]) {
      ctx.beginPath();
      ctx.ellipse(x + CELL * lx, y + CELL * ly, 4.5, 2.4, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** The Bell Tower's bell over its 2×2 frame: it swings when it strikes, and counts down the last seconds. */
function drawBell(ctx: CanvasRenderingContext2D, world: World) {
  const spot = BOARDS[world.hud.map].bell;
  if (!spot) return;
  const x = (spot[0] + 1) * CELL;
  const y = (spot[1] + 1) * CELL;
  const bell = world.bell;
  const quiet = bell?.quiet ?? 0;
  const painted = getSprites().bellFrame;
  if (ready(painted)) {
    // The painted bell in its frame: a shadow, then the whole frame rocks from the top while it strikes.
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(x, y + CELL - 8, CELL * 0.85, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    const rock = quiet > 0 ? Math.sin(world.anim * 14) * 0.07 * (quiet / FLOOR.bellQuiet) : 0;
    ctx.translate(x, y - CELL + 4);
    ctx.rotate(rock);
    const h = CELL * 2 - 4;
    const w = (h * painted.naturalWidth) / painted.naturalHeight;
    ctx.drawImage(painted, -w / 2, 0, w, h);
    ctx.restore();
  } else {
    ctx.save();
    // The frame: a dark timber square under the bell.
    ctx.fillStyle = "rgba(30,20,16,0.92)";
    ctx.fillRect(x - CELL + 3, y - CELL + 3, CELL * 2 - 6, CELL * 2 - 6);
    ctx.strokeStyle = "rgba(120,84,48,0.9)";
    ctx.lineWidth = 4;
    ctx.strokeRect(x - CELL + 5, y - CELL + 5, CELL * 2 - 10, CELL * 2 - 10);
    ctx.beginPath();
    ctx.moveTo(x - CELL + 5, y - CELL + 14);
    ctx.lineTo(x + CELL - 5, y - CELL + 14);
    ctx.stroke();
    // The bell: swings while it strikes.
    const swing = quiet > 0 ? Math.sin(world.anim * 14) * 0.35 * (quiet / 2.5) : Math.sin(world.anim * 1.2) * 0.03;
    ctx.translate(x, y - CELL + 14);
    ctx.rotate(swing);
    const g = ctx.createLinearGradient(-26, 0, 26, 0);
    g.addColorStop(0, "#8a6420");
    g.addColorStop(0.45, "#f0cf78");
    g.addColorStop(1, "#7a5618");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.quadraticCurveTo(-12, 30, -28, 52);
    ctx.lineTo(28, 52);
    ctx.quadraticCurveTo(12, 30, 10, 6);
    ctx.quadraticCurveTo(0, -2, -10, 6);
    ctx.fill();
    ctx.fillStyle = "#5a3e12";
    ctx.beginPath();
    ctx.arc(0, 56, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (!bell) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "600 13px Georgia, serif";
  if (quiet > 0) {
    // Every tower is listening: a gold hush over the room.
    ctx.fillStyle = `rgba(230,195,106,${0.08 + 0.06 * Math.sin(world.anim * 10)})`;
    ctx.fillRect(0, 0, world.w, world.h);
    ctx.fillStyle = "#f3e2c4";
    ctx.fillText("The towers are listening", x, y + CELL + 16);
  } else if (world.hud.phase === "combat" && bell.next <= FLOOR.bellWarn) {
    ctx.fillStyle = "#e6c36a";
    ctx.fillText(`Strikes in ${Math.ceil(bell.next)}`, x, y + CELL + 16);
  }
  ctx.restore();
}

/** The Courtyard's dry fountain on its 2×2 block (painted when the art exists). */
function drawFountainProp(ctx: CanvasRenderingContext2D, world: World, art: Partial<Record<SpriteName, HTMLImageElement>>) {
  const spot = BOARDS[world.hud.map].fountain;
  if (!spot) return;
  const x = (spot[0] + 1) * CELL;
  const y = (spot[1] + 1) * CELL;
  if (ready(art.fountain)) fit(ctx, art.fountain, x, y, CELL * 2 - 2, CELL * 2 - 2);
  else drawFountain(ctx, x, y);
}

/** The Siege's drop points: faint chalk targets that glow before a wave that lands paratroopers on them. */
function drawDrops(ctx: CanvasRenderingContext2D, world: World) {
  const cells = BOARDS[world.hud.map].drops;
  if (!cells) return;
  const waiting = world.hud.phase === "prep" || world.hud.phase === "combat" || world.hud.phase === "consequence";
  cells.forEach(([c, r], i) => {
    const soon = world.landings.filter((l) => l.drop === i).reduce<number | null>((m, l) => (m == null ? l.left : Math.min(m, l.left)), null);
    const p = roundedSpot(world.points, c * CELL + CELL / 2, r * CELL + CELL / 2);
    drawDropMarker(ctx, p.x, p.y, waiting && world.hud.dropWave.includes(i), soon, world.anim);
  });
}

function fit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  maxW: number,
  maxH: number,
) {
  const ar = img.naturalWidth / img.naturalHeight;
  let h = maxH;
  let w = h * ar;
  if (w > maxW) {
    w = maxW;
    h = w / ar;
  }
  ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
}

/**
 * A tower's reach, shown as what it can actually hit: the stretch of carpet inside its range glows and the
 * rest of the carpet dims (fruit only walk the carpet's centre line, so this is exact). Towers that help
 * other towers ring the towers in reach. The range circle stays, faint. While placing, a label says how
 * many tiles of carpet that spot covers.
 */
function drawReach(
  ctx: CanvasRenderingContext2D,
  world: World,
  x: number,
  y: number,
  kind: TowerKind,
  range: number,
  self: World["towers"][number] | null,
  placing: boolean,
) {
  const shape = reachShape(kind, range);
  const points = world.points;
  // Every open piece of carpet, each tile once (a board with doors has several).
  const segs = world.segments.length ? world.segments : [points];
  const whole = range >= GLOBAL_RANGE;
  ctx.save();
  // The circle it aims with (the Orrery's reaches past its orbit; the Gourd Gate has none, only its strip).
  if (shape.mode !== "none" && shape.mode !== "gate" && !whole) {
    ctx.beginPath();
    ctx.arc(x, y, shape.outer, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(198,161,90,0.22)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Hits that land outside that circle (the Serpent Quill's line, the Foot of the Law's sole): a fainter one.
  if (shape.beyond?.radius && !whole) {
    ctx.beginPath();
    ctx.arc(x, y, shape.beyond.radius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(198,161,90,0.13)";
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  let label = "";
  if ((shape.mode === "carpet" || shape.mode === "gate") && points.length > 1) {
    const gate = shape.mode === "gate";
    const reach = gate
      ? gateStrip(segs[nearestSegment(segs, x, y).seg] ?? points, x, y, world.hud.map === "overflow")
      : whole
        ? { stretches: segs.flatMap((s) => s.slice(1).map((p, i) => ({ x1: s[i].x, y1: s[i].y, x2: p.x, y2: p.y }))), length: 0 }
        : segs.length > 1
          ? carpetInReachAll(segs, x, y, shape.outer, shape.inner)
          : carpetInReach(points, x, y, shape.outer, shape.inner);
    // Dim the carpet it can't reach...
    const round = isBand(world) ? CELL / 2 : 0;
    if (!whole) {
      ctx.beginPath();
      for (const s of segs) traceLine(ctx, s, round);
      ctx.strokeStyle = "rgba(10,6,8,0.5)";
      ctx.lineWidth = CELL - 8;
      ctx.lineJoin = round ? "round" : "miter";
      ctx.lineCap = "butt";
      ctx.stroke();
    }
    // ...and light the stretches it can: a warm band, a bright centre line, and a tick at each end.
    // Stretches that meet at a bend are drawn as one run, so the bend isn't lit twice.
    const runs: Array<Array<{ x: number; y: number }>> = [];
    for (const s of reach.stretches) {
      const run = runs[runs.length - 1];
      const end = run?.[run.length - 1];
      if (end && Math.hypot(end.x - s.x1, end.y - s.y1) < 0.5) run.push({ x: s.x2, y: s.y2 });
      else runs.push([{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }]);
    }
    for (const run of runs) {
      ctx.beginPath();
      traceLine(ctx, run, round);
      ctx.lineJoin = round ? "round" : "miter";
      ctx.strokeStyle = "rgba(230,195,106,0.24)";
      ctx.lineWidth = CELL - 8;
      ctx.lineCap = "butt";
      ctx.stroke();
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(243,226,196,0.85)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.stroke();
    }
    if (!whole) {
      ctx.fillStyle = "rgba(243,226,196,0.95)";
      for (const s of reach.stretches)
        for (const [px, py] of [
          [s.x1, s.y1],
          [s.x2, s.y2],
        ]) {
          // Only where coverage starts or stops (not at a carpet bend inside reach).
          if (segs.some((s) => s.some((p) => Math.hypot(p.x - px, p.y - py) < 0.5))) continue;

          ctx.beginPath();
          ctx.arc(px, py, 3, 0, Math.PI * 2);
          ctx.fill();
        }
    }
    const tiles = Math.round((reach.length / CELL) * 2) / 2;
    label = gate
      ? "Holds fruit here"
      : whole
        ? "Whole carpet"
        : tiles > 0
          ? `${tiles} ${tiles === 1 ? "tile" : "tiles"} of carpet`
          : "No carpet in reach";
    if (shape.beyond && tiles > 0) label += ` · ${shape.beyond.note}`;
  }
  // Towers it helps: the Reading Lamp's reach, or the Quack-Liber's speed-up.
  const helps = shape.mode === "towers" ? range : shape.aura ? world.hud.quackAura : 0;
  if (helps > 0) {
    let n = 0;
    for (const t of world.towers) {
      if (t === self || PASSIVE.includes(t.kind)) continue;
      if ((t.x - x) ** 2 + (t.y - y) ** 2 > helps * helps) continue;
      n++;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 20, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(111,198,239,0.85)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (shape.mode === "towers") label = n ? `Boosts ${n} ${n === 1 ? "tower" : "towers"}` : "No towers in reach";
    else if (n) label += ` · speeds up ${n}`;
  }
  if (placing && label) {
    ctx.font = "600 11px 'Outfit Variable', Outfit, sans-serif";
    const w = ctx.measureText(label).width + 12;
    const lx = Math.max(w / 2 + 2, Math.min(world.w - w / 2 - 2, x));
    const ly = y - CELL * 0.5 - 12 < 10 ? y + CELL * 0.5 + 12 : y - CELL * 0.5 - 12;
    ctx.fillStyle = "rgba(20,12,16,0.85)";
    roundRect(ctx, lx - w / 2, ly - 9, w, 18, 9);
    ctx.fill();
    ctx.fillStyle = "#f3e2c4";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, lx, ly);
  }
  ctx.restore();
}

/**
 * How each room is lit and dyed, on top of the shared art: a colour wash over the floor ([colour, strength]),
 * the carpet's dye (its hue only, so the weave shows through), and where the room's light falls
 * (x and y as shares of the board, its reach as a share of the board's width, and its colour).
 * The Reading Room, Sorting Room, Bell Tower and Rotunda have no wash: it dulls their painted floors.
 * The Stacks keep the original look; the Archive keeps its dark (that's its rule).
 */
/** The room whose look a board uses: its own, or the room a test room is a version of. */
const lookOf = (world: World) => BOARDS[world.hud.map].look ?? world.hud.map;

const ROOM_LOOK: Partial<
  Record<string, { floor?: [string, number]; carpet?: string; light?: { x: number; y: number; r: number; color: string; a: number } }>
> = {
  // Storage overflow: dusty, cooler, a faded rust-brown runner, one bare bulb.
  annex: { floor: ["#6f7a6a", 0.35], carpet: "#b0582a", light: { x: 0.7, y: 0.25, r: 0.45, color: "236,226,190", a: 0.16 } },
  // The balcony: warm lamplight from above, a royal-blue runner.
  mezzanine: { floor: ["#a8742a", 0.3], carpet: "#2f4fa8", light: { x: 0.5, y: 0.05, r: 0.7, color: "255,196,110", a: 0.2 } },
  // Rare Books: green baize under the glass cases.
  rarebooks: { carpet: "#1f7a4a", light: { x: 0.5, y: 0.5, r: 0.4, color: "255,214,140", a: 0.14 } },
  // The Great Hall: cold stone and moonlight through high windows, a purple carpet of state.
  greathall: { floor: ["#5a6a8a", 0.4], carpet: "#6a2fa0", light: { x: 0.15, y: 0.0, r: 0.8, color: "170,196,255", a: 0.16 } },
  // The Reading Room: honey wood and green banker's lamps, a teal runner.
  readingroom: { carpet: "#1f7f86", light: { x: 0.5, y: 0.5, r: 0.6, color: "190,255,190", a: 0.1 } },
  // The Sorting Room: grey concrete and strip lights, a mustard runner between the belts.
  sorting: { carpet: "#b88a1e", light: { x: 0.5, y: 0.0, r: 0.75, color: "220,235,255", a: 0.14 } },
  // The Greenhouse: green glass light from above, a terracotta path.
  greenhouse: { floor: ["#4f7a3a", 0.4], carpet: "#b0552e", light: { x: 0.6, y: 0.1, r: 0.8, color: "200,255,170", a: 0.18 } },
  // The Courtyard: moonlight over the flagstones (the runner keeps the library's crimson).
  courtyard: { light: { x: 0.75, y: 0.1, r: 0.8, color: "190,205,255", a: 0.16 } },
  // The Bell Tower: cold stone, a deep red runner, moonlight through the louvres.
  // The Rotunda: warm parquet under a skylight in the middle of the room.
  rotunda: { carpet: "#7d1c3a", light: { x: 0.55, y: 0.55, r: 0.55, color: "255,226,170", a: 0.16 } },
  // The Hall of Doors: cold marble, a plum runner, light pooled round the signpost.
  halldoors: { carpet: "#6a2346", light: { x: 0.47, y: 0.5, r: 0.5, color: "255,230,190", a: 0.14 } },
  // Meridian Nexus: cool office lino under strip lights; the runner stays crimson.
  meridian: { floor: ["#56606e", 0.5], light: { x: 0.65, y: 0.2, r: 0.8, color: "210,230,255", a: 0.12 } },
  belltower: { carpet: "#8a1f2a", light: { x: 0.5, y: 0.45, r: 0.5, color: "230,200,140", a: 0.14 } },
};

/** The Post (pamphlet)'s straight: a faint orange wash over its tiles and an arrowhead at the corner where it goes off. */
function drawLegWash(ctx: CanvasRenderingContext2D, leg: ReturnType<typeof carpetLegs>[number]) {
  ctx.save();
  ctx.fillStyle = "rgba(232,116,42,0.22)";
  for (const [c, r] of leg.tiles) ctx.fillRect(c * CELL + 2, r * CELL + 2, CELL - 4, CELL - 4);
  const ang = Math.atan2(leg.b.y - leg.a.y, leg.b.x - leg.a.x);
  ctx.translate(leg.b.x - Math.cos(ang) * CELL * 0.55, leg.b.y - Math.sin(ang) * CELL * 0.55);
  ctx.rotate(ang);
  ctx.fillStyle = "rgba(255,170,90,0.9)";
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-5, -7);
  ctx.lineTo(-5, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A soft pool of the room's own light. */
function drawRoomLight(ctx: CanvasRenderingContext2D, world: World, l: { x: number; y: number; r: number; color: string; a: number }) {
  const x = l.x * world.w;
  const y = l.y * world.h;
  const r = l.r * world.w;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${l.color},${l.a})`);
  g.addColorStop(1, `rgba(${l.color},0)`);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, world.w, world.h);
  ctx.restore();
}

/** Rooms with their own furniture on the shelf cells and their own exit (the rest use the Stacks' shelves and door). */
const ROOM_ART: Partial<Record<string, { shelf: SpriteName; door?: SpriteName }>> = {
  archive: { shelf: "archiveCabinet", door: "archiveVault" },
  rarebooks: { shelf: "rarebooksCase", door: "rarebooksDoor" },
  annex: { shelf: "annexStorage", door: "annexHatch" },
  sorting: { shelf: "sortingCage", door: "sortingDoor" },
  greenhouse: { shelf: "greenhousePlanter", door: "greenhouseDoor" },
  belltower: { shelf: "belltowerBeam", door: "belltowerDoor" },
};

function drawShelves(
  ctx: CanvasRenderingContext2D,
  world: World,
  art: Partial<Record<SpriteName, HTMLImageElement>>,
) {
  // The same cells the engine keeps clear of cannons.
  const spots = [...world.shelfCells].map((k) => k.split(",").map(Number) as [number, number]);
  const ownShelf = ROOM_ART[lookOf(world)]?.shelf;
  const furniture = ownShelf ? art[ownShelf] : undefined;
  const shelf = art.shelf;
  // The Bell Tower's bell stands on its own 2×2 block of shelf cells: drawn by drawBell, not here.
  const bellAt = BOARDS[world.hud.map].bell;
  const underBell = (c: number, r: number) => Boolean(bellAt && ready(art.bellFrame) && c - bellAt[0] >= 0 && c - bellAt[0] <= 1 && r - bellAt[1] >= 0 && r - bellAt[1] <= 1);
  // The Courtyard: hedges and statues (painted when the art exists); the fountain's block is drawn by drawFountainProp.
  const board = BOARDS[world.hud.map];
  if (board.fountain) {
    const [fc, fr] = board.fountain;
    const statue = new Set((board.statues ?? []).map(([c, r]) => `${c},${r}`));
    for (const [c, r] of spots) {
      if (c - fc >= 0 && c - fc <= 1 && r - fr >= 0 && r - fr <= 1) continue;
      const isStatue = statue.has(`${c},${r}`);
      const img = isStatue ? art.statue : art.hedge;
      if (ready(img)) fit(ctx, img, c * CELL + CELL / 2, r * CELL + CELL / 2, CELL - 2, CELL - 2);
      else if (isStatue) drawStatue(ctx, c, r);
      else drawHedge(ctx, c, r);
    }
    return;
  }
  const bays = board.bays ?? [];
  const scene = roomScene(world);
  for (const [c, r] of spots) {
    if (underBell(c, r)) continue;
    // The Rotunda's desk stands on its own cell: drawn by drawDoors, not as a shelf.
    if (board.desk && c === board.desk[0] && r === board.desk[1]) continue;
    // The Flooded Basement's pipe and gauge have their cells to themselves: drawn by drawBasement, not on a bookcase.
    if ([board.pipe, board.gauge].some((p) => p && c === p[0] && r === p[1])) continue;
    // Meridian Nexus: desks, filing cabinets, vats and partition walls, by code.
    if (drawMeridianShelf(ctx, world, c, r)) continue;
    const x = c * CELL + CELL / 2;
    const y = r * CELL + CELL / 2;
    const bay = bays.findIndex((b) => c >= b.cols[0] && c <= b.cols[1] && r >= b.rows[0] && r <= b.rows[1]);
    if (bay >= 0) {
      // A rolling steel shelf unit; the bay's units slide for a moment after its crank turns.
      const anim = world.crankAnim?.bay === bay ? world.crankAnim : null;
      const dy = anim ? -anim.dir * (anim.left / 0.5) * CELL * 0.5 : 0;
      const [c0, c1] = bays[bay].cols;
      if (scene?.bay) {
        // The room draws a row as one long carriage: once, at its first tile.
        if (c === c0) scene.bay(ctx, c * CELL, r * CELL + dy, (c1 - c0 + 1) * CELL, r);
        continue;
      }
      if (ready(art.shelfUnit)) fit(ctx, art.shelfUnit, x, y + dy, CELL - 2, CELL - 2);
      else {
        ctx.fillStyle = "#4f5c51";
        ctx.fillRect(c * CELL + 2, r * CELL + 3 + dy, CELL - 4, CELL - 6);
        ctx.strokeStyle = "#2c342d";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(c * CELL + 2, r * CELL + 3 + dy, CELL - 4, CELL - 6);
        const tones = ["#8a6a48", "#6d5a7a", "#a08a5a", "#5a6f7a", "#7a4a3a"];
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = tones[(c * 3 + r * 5 + i) % tones.length];
          ctx.fillRect(c * CELL + 5 + i * ((CELL - 10) / 4), r * CELL + 7 + dy, (CELL - 10) / 4 - 2, CELL - 14);
        }
      }
      continue;
    }
    // A room that draws its own bays draws the rest of its furniture too.
    if (scene?.bay) continue;
    if (ready(furniture)) {
      // Furniture stands square (no tilt), a touch bigger or smaller cell to cell.
      ctx.save();
      ctx.translate(x, y + 1);
      const scale = 0.94 + ((c * 7 + r * 3) % 3) * 0.03;
      ctx.scale(scale, scale);
      fit(ctx, furniture, 0, 0, CELL - 2, CELL - 2);
      ctx.restore();
      continue;
    }
    if (ready(shelf)) {
      ctx.save();
      ctx.translate(x, y + 2);
      ctx.rotate(((((c * 3 + r * 5) % 5) - 2) * 0.03));
      const scale = 0.92 + ((c + r) % 3) * 0.05;
      ctx.scale(scale, scale);
      fit(ctx, shelf, 0, 0, CELL - 4, CELL - 6);
      ctx.restore();
      continue;
    }
    const left = c * CELL + 6;
    const top = r * CELL + 8;
    ctx.fillStyle = "#3a241c";
    roundRect(ctx, left, top, CELL - 12, CELL - 16, 3);
    ctx.fill();
    const hues = ["#e23b4a", "#3f9a5c", "#e6c36a", "#6a4a8a", "#d8c4a4", "#2a6f8f"];
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = hues[(c + r + i) % hues.length];
      ctx.fillRect(left + 4 + i * 5.4, top + 6, 4, CELL - 30);
    }
  }
}

/** Painted art for the newer cannons: aiming ones sit on the shared base and turn; the rest stand. Sizes are the max box in px. */
const PAINTED_CANNON: Partial<Record<TowerKind, { aim: boolean; w: number; h: number }>> = {
  spitter: { aim: true, w: 44, h: 34 },
  ballista: { aim: true, w: 56, h: 34 },
  reader: { aim: true, w: 58, h: 24 },
  ink: { aim: true, w: 44, h: 36 },
  peeler: { aim: true, w: 54, h: 26 },
  bookworm: { aim: true, w: 46, h: 36 },
  bell: { aim: false, w: 40, h: 48 },
  hive: { aim: false, w: 34, h: 52 },
  lantern: { aim: false, w: 28, h: 50 },
  compost: { aim: false, w: 44, h: 42 },
  // Keeper signature towers: a little larger than the rest so they stand out.
  catalogue: { aim: false, w: 44, h: 56 },
  cauldron: { aim: false, w: 46, h: 54 },
  trebuchet: { aim: false, w: 48, h: 56 },
  scales: { aim: false, w: 44, h: 58 },
  desk: { aim: false, w: 56, h: 48 },
  press: { aim: false, w: 54, h: 54 },
  organ: { aim: false, w: 42, h: 62 },
  scope: { aim: false, w: 56, h: 56 },
  flask: { aim: false, w: 54, h: 50 },
  copycat: { aim: false, w: 42, h: 58 },
  stomp: { aim: false, w: 44, h: 60 },
  honey: { aim: false, w: 44, h: 58 },
  mimic: { aim: false, w: 44, h: 54 },
  lectern: { aim: false, w: 46, h: 56 },
  quackliber: { aim: false, w: 48, h: 56 },
  geese: { aim: false, w: 46, h: 54 },
  pamphlet: { aim: false, w: 52, h: 54 },
  driver: { aim: false, w: 38, h: 56 },
  pump: { aim: false, w: 44, h: 50 },
  lionblade: { aim: false, w: 40, h: 60 },
  underlings: { aim: false, w: 45, h: 58 },
  spire: { aim: false, w: 38, h: 64 },
  gourdgate: { aim: false, w: 58, h: 58 },
  bombard: { aim: false, w: 62, h: 60 },
  // Trick cannons.
  boomerang: { aim: false, w: 46, h: 50 },
  orrery: { aim: false, w: 38, h: 58 },
  plane: { aim: false, w: 44, h: 54 },
  quill: { aim: false, w: 42, h: 56 },
  globe: { aim: false, w: 46, h: 56 },
};

/** Draw an image fitted into a w×h box around (x, y), turned by rot. Flips upright when aiming left. */
function blitFit(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, maxW: number, maxH: number, rot = 0) {
  const ar = img.naturalWidth / img.naturalHeight;
  let h = maxH;
  let w = h * ar;
  if (w > maxW) {
    w = maxW;
    h = w / ar;
  }
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (Math.cos(rot) < 0) ctx.scale(1, -1);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/**
 * The Brass Telescope's art in two pieces: the tripod stays put, and the tube turns on its mount
 * toward the target (mirrored when the target is to the left, and kept to a believable tilt).
 */
function drawScopeArt(ctx: CanvasRenderingContext2D, img: HTMLImageElement, cx: number, cy: number, maxW: number, maxH: number, aim: number) {
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const k = Math.min(maxW / W, maxH / H);
  const left = Math.cos(aim) < 0;
  // In the painting the tube points up and to the right at about this angle.
  const rest = -0.245;
  const want = left ? Math.atan2(Math.sin(aim), -Math.cos(aim)) : aim;
  const turn = Math.max(-1, Math.min(0.75, want)) - rest;
  const cut = 0.41 * H; // where the tube's mount meets the tripod
  const legX = 0.12 * W; // leave out the dangling lens cap, which belongs to the tube
  const px = 0.445 * W; // the mount the tube turns on
  const py = 0.38 * H;
  ctx.save();
  ctx.translate(cx, cy);
  if (left) ctx.scale(-1, 1);
  ctx.drawImage(img, legX, cut, W - legX, H - cut, (legX - W / 2) * k, (cut - H / 2) * k, (W - legX) * k, (H - cut) * k);
  ctx.translate((px - W / 2) * k, (py - H / 2) * k);
  ctx.rotate(turn);
  ctx.drawImage(img, 0, 0, W, cut, -px * k, -py * k, W * k, cut * k);
  ctx.restore();
}

function drawPaintedCannon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  aim: number,
  kind: TowerKind,
  art: Partial<Record<SpriteName, HTMLImageElement>>,
  t: number,
  motion: TowerMotion = NO_MOTION,
): boolean {
  const spec = PAINTED_CANNON[kind];
  const img = art[kind as SpriteName];
  if (!spec || !ready(img)) return false;
  if (spec.aim && !ready(art.base)) return false;
  if (kind === "lantern") {
    const flick = 0.85 + Math.sin(t * 9) * 0.06 + Math.sin(t * 13) * 0.04;
    const glow = ctx.createRadialGradient(x, y - 10, 2, x, y - 10, 34);
    glow.addColorStop(0, `rgba(255,214,140,${0.5 * flick})`);
    glow.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 10, 34, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(x, y + 17, spec.aim ? 16 : spec.w * 0.4, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (spec.aim) {
    blit(ctx, art.base!, x, y + 6, 46);
    const kick = recoil(motion);
    blitFit(ctx, img, x - Math.cos(aim) * kick, y - 2 - Math.sin(aim) * kick, spec.w, spec.h, aim);
    return true;
  }
  if (kind === "scope") {
    drawScopeArt(ctx, img, x, y + 18 - spec.h / 2, spec.w, spec.h, aim);
    return true;
  }
  // Animated (Blender strips) when they've loaded; the still painting until then.
  const h = Math.min(spec.h, spec.w / (img.naturalWidth / img.naturalHeight));
  if (!drawStrip(ctx, kind, img, x, y + 18 - spec.h / 2 + h / 2, spec.w, spec.h, t, motion)) {
    const sway = kind === "bell" ? Math.sin(t * 2) * 0.04 : 0;
    blitFit(ctx, img, x, y + 18 - spec.h / 2, spec.w, spec.h, sway);
  }
  if (kind === "hive") {
    ctx.fillStyle = "#1b1410";
    for (let i = 0; i < 3; i++) {
      const a = t * 3 + i * 2.1;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 18, y - 12 + Math.sin(a * 1.3) * 7, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return true;
}

/** Sprites and on-board sizes (px) for the newer cannons' shots. */
const NEW_SHOT = {
  seed: { sprite: "shotSeed", size: 10 },
  fly: { sprite: "shotFly", size: 13 },
  ink: { sprite: "shotInk", size: 13 },
  peel: { sprite: "shotPeel", size: 14 },
  worm: { sprite: "shotWorm", size: 14 },
} as const satisfies Record<string, { sprite: SpriteName; size: number }>;

const UNIT_H = { melon: 52, corn: 48, pumpkin: 58, karl: 108, goose: 46, cat: 46 } as const;
/**
 * Act three: the stone melon is a little squat and heavy, the gall small, the borrower a lanky runner. Then the rooms'
 * own fruit, then the Siege's geese and cats (the bosses as big as Karl's little brother).
 */
const LOOK_H = {
  pit: 50, gall: 34, borrower: 46, express: 48, parcel: 58, sprout: 30, squash: 58, chimer: 48, gargoyle: 56, wormgourd: 50, wormqueen: 64, watermelon: 46, draingourd: 58,
  honker: 46, gosling: 26, matriarch: 88, whiskers: 44, boxcat: 48, para: 46, tank: 66, general: 88,
} as const;
type Look = keyof typeof LOOK_H;

function drawTower(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  aim: number,
  kind: TowerKind,
  orange: boolean,
  selected: boolean,
  art: Partial<Record<SpriteName, HTMLImageElement>>,
  t = 0,
  motion: TowerMotion = NO_MOTION,
) {
  const bf = buildFrame(motion);
  // Standing, or going up through its own build strip (drawStrip picks the frame): drawn as it is.
  if (bf < 0 || (BUILD_SHEETS[kind] && ready(getStrips()[`build-${kind}`]))) {
    drawTowerBody(ctx, x, y, aim, kind, orange, selected, art, t, motion);
    return;
  }
  // Without a strip (the turning cannons, code-drawn ones): the same rise, squashed and stretched from its base.
  const [sy, sx, a] = BUILD_ANIM.poses[bf];
  const foot = y + 18;
  ctx.save();
  ctx.translate(x, foot);
  ctx.scale(sx, sy);
  ctx.translate(-x, -foot);
  ctx.globalAlpha *= a;
  drawTowerBody(ctx, x, y, aim, kind, orange, selected, art, t, motion);
  ctx.restore();
}

function drawTowerBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  aim: number,
  kind: TowerKind,
  orange: boolean,
  selected: boolean,
  art: Partial<Record<SpriteName, HTMLImageElement>>,
  t = 0,
  motion: TowerMotion = NO_MOTION,
) {
  if (DRAWN_KINDS.includes(kind)) {
    if (!drawPaintedCannon(ctx, x, y, aim, kind, art, t, motion)) drawCannon(ctx, x, y, aim, kind, t);
    if (selected) ring(ctx, x, y);
    return;
  }
  const base = art.base;
  if (kind === "fire" || kind === "freeze") {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 36);
    glow.addColorStop(0, kind === "fire" ? "rgba(232,136,58,0.28)" : "rgba(150,190,210,0.2)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 36, 0, Math.PI * 2);
    ctx.fill();
  }
  if (kind === "still") {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (ready(art.still)) {
      if (!drawStrip(ctx, "still", art.still, x, y + 28, Infinity, 52, t, motion)) blit(ctx, art.still, x, y + 2, 52);
    }
    else if (ready(base)) {
      blit(ctx, base, x, y + 8, 40);
      ctx.fillStyle = "#6a4a8a";
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 9, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (selected) ring(ctx, x, y);
    return;
  }
  const barrel =
    kind === "fire" && ready(art.fireBarrel)
      ? art.fireBarrel
      : kind === "freeze" && ready(art.freezeBarrel)
        ? art.freezeBarrel
        : kind === "mortar" || orange
          ? art.allyBarrel
          : art.barrel;
  if (ready(base) && ready(barrel)) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    blit(ctx, base, x, y + 6, 46);
    const tall = kind === "fire" || kind === "freeze" ? 32 : kind === "mortar" ? 34 : 28;
    const kick = recoil(motion);
    blit(ctx, barrel, x - Math.cos(aim) * kick, y - 2 - Math.sin(aim) * kick, tall, aim);
  } else {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#2a1c16";
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(aim);
    ctx.fillStyle = kind === "mortar" ? "#c46a28" : "#2f6b3e";
    roundRect(ctx, 0, -6, 22, 12, 4);
    ctx.fill();
    ctx.fillStyle = kind === "mortar" ? "#e8883a" : "#e23b4a";
    ctx.beginPath();
    ctx.arc(16, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (selected) ring(ctx, x, y);
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = "#e6c36a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 24, 0, Math.PI * 2);
  ctx.stroke();
}

/** A health bar over a code-drawn fruit. */
function hpBar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, hp: number) {
  const bw = r * 2;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(x - bw / 2, y - r - 10, bw, 4);
  ctx.fillStyle = barFill(hp, false);
  ctx.fillRect(x - bw / 2, y - r - 10, bw * Math.max(0, hp), 4);
}

/** Sprout stand-in: a small green melon shoot with two leaves. */
function drawSproutShape(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, hp: number, anim: number) {
  const sway = Math.sin(anim * 5 + x * 0.1) * 0.15;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#4f9a3a";
  ctx.beginPath();
  ctx.arc(0, 3, r * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#245a1c";
  ctx.lineWidth = 1.2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(0, 3, r * 0.8, -0.4 + i * 0.4, 0.4 + i * 0.4);
    ctx.stroke();
  }
  ctx.rotate(sway);
  ctx.strokeStyle = "#8fdc6a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.4);
  ctx.lineTo(0, -r * 1.3);
  ctx.stroke();
  ctx.fillStyle = "#8fdc6a";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 4, -r * 1.3, 4.5, 2.2, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (hp < 0.995) hpBar(ctx, x, y, r, hp);
}

/** Gargoyle Gourd stand-in: a grey stone squash with stubby wings; it glows faintly while awake. */
function drawGargoyleShape(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, hp: number, anim: number, awake: boolean) {
  ctx.save();
  ctx.translate(x, y);
  if (awake) {
    ctx.shadowColor = "rgba(200,220,255,0.95)";
    ctx.shadowBlur = 14;
  }
  const flap = awake ? Math.sin(anim * 22) * 0.5 : 0;
  ctx.fillStyle = "#6f6f78";
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * r * 0.75, -r * 0.3);
    ctx.rotate(side * (0.5 + flap));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * r * 0.75, -r * 0.45);
    ctx.lineTo(side * r * 0.55, r * 0.1);
    ctx.lineTo(side * r * 0.3, r * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#8a8a92";
  ctx.beginPath();
  ctx.ellipse(0, 2, r, r * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(40,40,48,0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.6);
  ctx.lineTo(0, r * 0.7);
  ctx.moveTo(-r * 0.35, -r * 0.2);
  ctx.quadraticCurveTo(-r * 0.2, 0, -r * 0.15, r * 0.6);
  ctx.moveTo(r * 0.35, -r * 0.2);
  ctx.quadraticCurveTo(r * 0.2, 0, r * 0.15, r * 0.6);
  ctx.stroke();
  ctx.fillStyle = awake ? "#cfe0ff" : "#3a3a42";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * r * 0.3, -r * 0.15, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (hp < 0.995) hpBar(ctx, x, y, r, hp);
}

/** Room fruit marks drawn over the base fruit while their art loads. */
function drawNativeMark(ctx: CanvasRenderingContext2D, e: World["enemies"][number], anim: number) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.native === "express") {
    // A red EXPRESS stamp: a tilted ink box with two bars, no letters.
    ctx.rotate(-0.35);
    ctx.strokeStyle = "rgba(214,40,52,0.95)";
    ctx.lineWidth = 2;
    ctx.strokeRect(-e.r * 0.85, -e.r * 0.35, e.r * 1.7, e.r * 0.7);
    ctx.fillStyle = "rgba(214,40,52,0.85)";
    ctx.fillRect(-e.r * 0.6, -e.r * 0.15, e.r * 1.2, 2);
    ctx.fillRect(-e.r * 0.6, e.r * 0.08, e.r * 0.8, 2);
  } else if (e.native === "parcel" && e.wrapped) {
    // Brown paper over the pumpkin, tied with string.
    ctx.fillStyle = "#b08a5a";
    ctx.strokeStyle = "#6a4a28";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-e.r * 0.95, -e.r * 0.8, e.r * 1.9, e.r * 1.7, 4);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#efe2c4";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -e.r * 0.8);
    ctx.lineTo(0, e.r * 0.9);
    ctx.moveTo(-e.r * 0.95, 0);
    ctx.lineTo(e.r * 0.95, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-4, -e.r * 0.85, 4, 2.5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(4, -e.r * 0.85, 4, 2.5, 0.4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.native === "squash") {
    // Trailing tendrils.
    ctx.strokeStyle = "#6fbf4a";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = Math.PI * 0.6 + i * 0.9 + Math.sin(anim * 2 + i) * 0.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * e.r * 0.8, Math.sin(a) * e.r * 0.8);
      ctx.quadraticCurveTo(Math.cos(a) * e.r * 1.5, Math.sin(a) * e.r * 1.1, Math.cos(a + 0.4) * e.r * 1.6, Math.sin(a + 0.4) * e.r * 1.6);
      ctx.stroke();
    }
    ctx.fillStyle = "#6fbf4a";
    ctx.beginPath();
    ctx.ellipse(e.r * 0.5, -e.r * 0.85, 5, 2.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.native === "chimer") {
    // A little gold bell tied on, swinging.
    ctx.translate(e.r * 0.7, -e.r * 0.7);
    ctx.rotate(Math.sin(anim * 9 + e.x * 0.1) * 0.5);
    ctx.fillStyle = "#e6c36a";
    ctx.strokeStyle = "#7a5618";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.quadraticCurveTo(-3, 4, -5, 7);
    ctx.lineTo(5, 7);
    ctx.quadraticCurveTo(3, 4, 2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 8, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  kind: keyof typeof UNIT_H,

  x: number,
  y: number,
  r: number,
  hp: number,
  anim: number,
  boss: boolean,
  art: Partial<Record<SpriteName, HTMLImageElement>>,
  faceLeft: boolean,
  look: Look | null = null,
  status: { bob?: number; tint?: { body: Body; alpha: number } | null; motion?: EnemyMotion } = {},
) {
  const img = look ? art[look] : kind === "goose" || kind === "cat" ? undefined : art[kind];
  const height = look ? LOOK_H[look] : UNIT_H[kind];
  // Its Blender strip (a walk and a flinch), once loaded; it hops in the strip, so no code bob then.
  const stripKey = (look ?? kind) as string;
  const sheet = ENEMY_SHEETS[stripKey];
  const strip = sheet && status.motion ? getStrips()[`enemy-${stripKey}`] : undefined;
  const animated = ready(strip) && ready(img);
  if (ready(img)) {
    const bob = animated ? 0 : Math.sin(anim * 3 + x * 0.05) * (boss ? 0 : 1.2) * (status.bob ?? 1);
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.beginPath();
    ctx.ellipse(x, y + height * 0.36, height * 0.28, height * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y + bob);
    if (faceLeft) ctx.scale(-1, 1);
    // The gall glows lime, so the small healer reads on the carpet next to fruit twice its size.
    ctx.shadowColor = look === "gall" ? "rgba(160,240,90,0.95)" : "rgba(243,226,196,0.55)";
    ctx.shadowBlur = look === "gall" ? 12 : 7;
    const w = height * (img.naturalWidth / img.naturalHeight);
    // Where the picture goes: the whole painting, or one frame of its strip (scaled so the painting in it is
    // `height` tall, its base where the painting's would be).
    let src: CanvasImageSource = img;
    let sx = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    let dx = -w / 2;
    let dy = -height / 2;
    let dw = w;
    let dh = height;
    if (animated && sheet && status.motion) {
      const m = status.motion;
      const frame =
        m.since < ENEMY_ANIM.hit / ENEMY_ANIM.hitFps
          ? ENEMY_ANIM.walk + Math.min(ENEMY_ANIM.hit - 1, Math.floor(m.since * ENEMY_ANIM.hitFps))
          : Math.floor(m.walk * ENEMY_ANIM.walkFps) % ENEMY_ANIM.walk;
      const s = height / ENEMY_FRAME.px;
      src = strip!;
      sx = frame * sheet.w;
      sw = sheet.w;
      sh = sheet.h;
      dw = sheet.w * s;
      dh = sheet.h * s;
      dx = -dw / 2;
      dy = height / 2 + ENEMY_FRAME.foot * ENEMY_FRAME.px * s - dh;
    }
    ctx.drawImage(src, sx, 0, sw, sh, dx, dy, dw, dh);
    const tint = status.tint;
    if (tint && tint.alpha > 0) {
      // The body look: a copy of the picture tinted once and reused, laid over it (the strip is tinted whole).
      const tinted = tintedSprite(src as HTMLImageElement, tint.body);
      if (tinted) {
        const k = tinted.width / (src as HTMLImageElement).naturalWidth;
        ctx.shadowColor = "transparent";
        ctx.globalAlpha = tint.alpha;
        ctx.drawImage(tinted, sx * k, 0, sw * k, sh * k, dx, dy, dw, dh);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    if (hp < 0.995) {
      const bw = Math.min(44, height * 0.55);
      const top = y - height * 0.48;
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(x - bw / 2, top, bw, 4);
      ctx.fillStyle = barFill(hp, boss);
      ctx.fillRect(x - bw / 2, top, bw * Math.max(0, hp), 4);
    }
    return;
  }

  ctx.save();
  ctx.translate(x, y);
  if (kind === "corn") {
    ctx.fillStyle = "#e6c36a";
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.7, r, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8a6a20";
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, i * 3);
      ctx.lineTo(r * 0.5, i * 3);
      ctx.stroke();
    }
  } else if (kind === "pumpkin" || kind === "karl") {
    ctx.fillStyle = boss ? "#d8661e" : "#e8883a";
    ctx.beginPath();
    ctx.ellipse(0, 2, r, r * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(90,40,10,0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.6);
    ctx.lineTo(0, r * 0.7);
    ctx.moveTo(-r * 0.35, -r * 0.2);
    ctx.quadraticCurveTo(-r * 0.2, 0, -r * 0.15, r * 0.6);
    ctx.moveTo(r * 0.35, -r * 0.2);
    ctx.quadraticCurveTo(r * 0.2, 0, r * 0.15, r * 0.6);
    ctx.stroke();
    ctx.fillStyle = "#2f6b3e";
    ctx.fillRect(-3, -r - 2, 6, 10);
    if (boss) {
      ctx.strokeStyle = "#e6c36a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4 + Math.sin(anim * 4) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = "#2f8f4e";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#14301c";
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, r, -0.4 + i * 0.35, 0.4 + i * 0.35);
      ctx.stroke();
    }
    ctx.fillStyle = "#e23b4a";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const bw = r * 2;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(x - bw / 2, y - r - 10, bw, 4);
  ctx.fillStyle = barFill(hp, boss);
  ctx.fillRect(x - bw / 2, y - r - 10, bw * Math.max(0, hp), 4);
}

/** Trail color for each kind of shot (r,g,b). */
function shotColor(element: string, orange: boolean): string {
  if (orange) return "232,136,58";
  switch (element) {
    case "fire":
      return "255,150,60";
    case "ice":
      return "170,215,240";
    case "mortar":
      return "232,136,58";
    case "potion":
      return "120,220,110";
    case "vial":
      return "185,120,255";
    case "ink":
      return "120,140,200";
    case "seed":
    case "peel":
      return "240,210,120";
    case "fly":
      return "200,200,170";
    case "worm":
      return "231,154,176";
    default:
      return "255,90,100";
  }
}

/**
 * Make a shot easy to spot on the dark floor: a short fading streak behind it
 * and a soft glow with a dark rim under it.
 */
function shotTrail(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number, color: string) {
  const dx = tx - x;
  const dy = ty - y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const tail = 34;
  const g = ctx.createLinearGradient(x, y, x - ux * tail, y - uy * tail);
  g.addColorStop(0, `rgba(${color},0.95)`);
  g.addColorStop(0.4, `rgba(${color},0.55)`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.strokeStyle = g;
  ctx.lineCap = "round";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - ux * tail, y - uy * tail);
  ctx.stroke();
  const glow = ctx.createRadialGradient(x, y, 3, x, y, 22);
  glow.addColorStop(0, `rgba(${color},0.7)`);
  glow.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.fill();
  // Dark disc with a bright rim, so the sprite pops off any floor.
  ctx.fillStyle = "rgba(10,6,8,0.6)";
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(${color},0.9)`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** A Quack-Liber ki blast: a glowing orange-gold ball with a short tapering trail behind it. */
function drawKiBlast(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const trail = ctx.createLinearGradient(-22, 0, 0, 0);
  trail.addColorStop(0, "rgba(255,170,60,0)");
  trail.addColorStop(1, "rgba(255,200,90,0.7)");
  ctx.fillStyle = trail;
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.quadraticCurveTo(-8, -5, 0, -5);
  ctx.lineTo(0, 5);
  ctx.quadraticCurveTo(-8, 5, -22, 0);
  ctx.fill();
  const pulse = 1 + Math.sin(t * 30) * 0.08;
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 10 * pulse);
  glow.addColorStop(0, "rgba(255,255,235,1)");
  glow.addColorStop(0.35, "rgba(255,214,90,0.95)");
  glow.addColorStop(0.75, "rgba(255,140,40,0.55)");
  glow.addColorStop(1, "rgba(255,120,30,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 10 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Quackarot's power-ups, under the towers: a soft golden flame under each tower a Quack-Liber's aura is boosting,
 * every tower while he's golden, and Tag Team's crackling line between two Quack-Libers.
 */
function drawPowerUps(ctx: CanvasRenderingContext2D, world: World) {
  const qs = world.towers.filter((t) => t.kind === "quackliber");
  const golden = world.hud.golden > 0;
  if (!qs.length && !golden) return;
  const reach2 = world.hud.quackAura * world.hud.quackAura;
  const t = world.anim;
  ctx.save();
  for (const tower of world.towers) {
    if (tower.kind === "quackliber" || PASSIVE.includes(tower.kind)) continue;
    const boosted = golden || qs.some((q) => (q.x - tower.x) ** 2 + (q.y - tower.y) ** 2 <= reach2);
    if (!boosted) continue;
    // A golden aura round the tower: a glow behind it, and flame tongues rising up both sides of it.
    const strong = golden ? 1 : 0.7;
    const glow = ctx.createRadialGradient(tower.x, tower.y + 4, 8, tower.x, tower.y + 4, 40);
    glow.addColorStop(0, `rgba(255,220,110,${0.6 * strong})`);
    glow.addColorStop(0.65, `rgba(255,190,70,${0.35 * strong})`);
    glow.addColorStop(1, "rgba(255,170,60,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(tower.x, tower.y + 4, 40, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    const tongues = world.reduced ? 0 : 8;
    for (let i = 0; i < tongues; i++) {
      const side = i % 2 ? 1 : -1;
      const k = (t * 1.4 + i / tongues + tower.id * 0.13) % 1;
      const fx = tower.x + side * (29 + Math.sin(t * 5 + i) * 3);
      const fy = tower.y + 20 - k * 44;
      const w = 6 * (1 - k * 0.7);
      ctx.fillStyle = `rgba(255,${200 + Math.round(k * 40)},${80 + Math.round(k * 80)},${0.85 * strong * (1 - k * 0.8)})`;
      ctx.beginPath();
      ctx.moveTo(fx - w, fy + 5);
      ctx.quadraticCurveTo(fx - side * 2, fy - 8, fx + w, fy + 5);
      ctx.fill();
    }
  }
  // Tag Team: two Quack-Libers and a crackling line between them.
  if (world.hud.tagTeam && qs.length >= 2) {
    const [a, b] = qs;
    const steps = 12;
    ctx.strokeStyle = "rgba(255,226,120,0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const jit = i === 0 || i === steps || world.reduced ? 0 : Math.sin(t * 40 + i * 2.3) * 4;
      const nx = -(b.y - a.y);
      const ny = b.x - a.x;
      const len = Math.hypot(nx, ny) || 1;
      const px = a.x + (b.x - a.x) * k + (nx / len) * jit;
      const py = a.y + (b.y - a.y) * k + (ny / len) * jit;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // Golden: a warm wash over the whole board.
  if (golden) {
    ctx.fillStyle = `rgba(255,214,90,${0.06 + Math.sin(t * 6) * 0.03})`;
    ctx.fillRect(0, 0, world.w, world.h);
  }
  ctx.restore();
}
