/** The sprites on disk, what the code asks for, and what each kind of picture should be. No browser needed. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { BUILD_ANIM, BUILD_SHEETS } from "../../src/game/buildAnims.ts";
import { ENEMY_ANIM, ENEMY_SHEETS } from "../../src/game/enemyAnims.ts";
import { POP_ANIM, POP_SHEETS } from "../../src/game/popAnims.ts";
import { TOWER_ANIM, TOWER_SHEETS } from "../../src/game/towerAnims.ts";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
export const SPRITES = join(ROOT, "public/sprites");

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

/** Every file under public/sprites, as the code names it: "overflow/pump.webp". */
export const installed = (): string[] => walk(SPRITES).map((f) => relative(SPRITES, f).replaceAll("\\", "/")).sort();

/** A WebP's size and whether it carries transparency, from its header. */
export function webpInfo(b: Buffer): { w: number; h: number; alpha: boolean } {
  if (b.length < 30 || b.toString("latin1", 0, 4) !== "RIFF" || b.toString("latin1", 8, 12) !== "WEBP") throw new Error("not a WebP file");
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return { alpha: Boolean(b[20] & 16), w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  if (kind === "VP8L") {
    const v = b.readUInt32LE(21);
    return { w: 1 + (v & 0x3fff), h: 1 + ((v >>> 14) & 0x3fff), alpha: Boolean((v >>> 28) & 1) };
  }
  return { alpha: false, w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
}

const bare = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

export interface RoomArt {
  room: string;
  /** The prefix its slots have in the art list ("ovf"), and its folder under public/sprites. */
  prefix: string;
  dir: string;
  delivered: string[];
}

/** Each room's DELIVERED list, read from its source. */
export function roomArt(): RoomArt[] {
  const dir = join(ROOT, "src/game");
  return readdirSync(dir)
    .filter((f) => /^room\w+\.ts$/.test(f))
    .flatMap((f) => {
      const code = bare(readFileSync(join(dir, f), "utf8"));
      const list = /const DELIVERED[^=]*=\s*\[([\s\S]*?)\]/.exec(code);
      if (!list) return [];
      const from = /`(\w+):\$\{n\}`,\s*`sprites\/([\w-]+)\/\$\{n\}\.webp`/.exec(code);
      const room = /(?:registerScene|designBoard)\("(\w+)"/.exec(code);
      if (!from || !room) throw new Error(`${f} has a DELIVERED list but not the usual addArt() line: teach scripts/art/files.ts how it loads`);
      return [{ room: room[1], prefix: from[1], dir: from[2], delivered: [...list[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]) }];
    });
}

/** Names made up as the game runs (`sprites/anim/${file}.webp`), spelled out. A new one must be added here. */
function computed(rooms: RoomArt[]): Record<string, string[]> {
  return {
    "sprites/cat-spine-${n}.webp": [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `cat-spine-${n}.webp`),
    "sprites/anim/${file}.webp": Object.keys(sheets()),
    ...Object.fromEntries(rooms.map((r) => [`sprites/${r.dir}/\${n}.webp`, r.delivered.map((n) => `${r.dir}/${n}.webp`)])),
  };
}

/** Every animation strip the game loads, and the size its table says it is. */
export function sheets(): Record<string, { w: number; h: number; frames: number }> {
  const out: Record<string, { w: number; h: number; frames: number }> = {};
  const add = (pre: string, table: Record<string, { w: number; h: number }>, frames: number) => {
    for (const [name, s] of Object.entries(table)) out[`anim/${pre}${name}.webp`] = { w: s.w * frames, h: s.h, frames };
  };
  add("", TOWER_SHEETS, TOWER_ANIM.idle + TOWER_ANIM.fire);
  add("enemy-", ENEMY_SHEETS, ENEMY_ANIM.walk + ENEMY_ANIM.hit);
  add("pop-", POP_SHEETS, POP_ANIM.pop);
  add("build-", BUILD_SHEETS, BUILD_ANIM.build);
  return out;
}

/** Every sprite the code names, and the files that name it. Comments don't count. */
export function referenced(): { files: Map<string, Set<string>>; unknown: string[] } {
  const rooms = roomArt();
  const spelled = computed(rooms);
  const files = new Map<string, Set<string>>();
  const unknown: string[] = [];
  const add = (sprite: string, by: string) => files.set(sprite, (files.get(sprite) ?? new Set()).add(by));
  const sources = [...walk(join(ROOT, "src")), join(ROOT, "index.html"), ...["how-to-play.html", "sw.js", "manifest.webmanifest"].map((f) => join(ROOT, "public", f))];
  for (const f of sources) {
    if (!/\.(tsx?|css|html|js|webmanifest)$/.test(f) || !existsSync(f)) continue;
    const by = relative(ROOT, f).replaceAll("\\", "/");
    const text = readFileSync(f, "utf8");
    for (const [name] of (/\.tsx?$/.test(f) ? bare(text) : text).matchAll(/sprites\/(?:\$\{[^}]*\}|[\w/.-])+\.(?:webp|png|jpe?g|svg|avif)/g)) {
      // roomX.ts files are told apart by folder; everything else by the text itself.
      if (!name.includes("$")) add(name.slice("sprites/".length), by);
      else if (spelled[name]) spelled[name].forEach((s) => add(s, by));
      else unknown.push(`${by}: ${name}`);
    }
  }
  return { files, unknown };
}

export type Kind = "solid" | "cutout" | "overlay" | "tile";
/**
 * What a slot expects. "solid" fills its box and has no transparency; "cutout" stands on its own with see-through
 * corners; "overlay" may reach the corners but must let something through; "tile" fills its tile, see-through or not.
 */
export function expects(sprite: string): { kind: Kind; w?: number; h?: number; square?: boolean; why: string } {
  const strip = sheets()[sprite];
  if (strip) return { kind: "cutout", w: strip.w, h: strip.h, why: "an animation strip: its table's frame size times its frame count" };
  const name = sprite.replace(/\.\w+$/, "");
  if (/^cat-room-/.test(name)) return { kind: "solid", w: 640, h: 360, why: "a Grand Catalogue room picture" };
  if (/^(portrait-|mynxi-)/.test(name)) return { kind: "solid", square: true, why: "a portrait" };
  if (name === "screen-title") return { kind: "solid", why: "the title screen" };
  if (/^(tile-floor|tile-carpet|carpet-path)/.test(name) || /^\w+\/(floor-|parquet$)/.test(name)) return { kind: "solid", square: true, why: "a floor or carpet, laid edge to edge" };
  if (/^\w+\/(wall-back|wall-side|wall-panel|ledge-front|runner)$/.test(name)) return { kind: "solid", why: "a wall, ledge or runner, repeated along its length" };
  if (/^tile-(bed|belt|stairs)$/.test(name)) return { kind: "tile", why: "drawn over a whole tile" };
  if (/^(tile-(vine|shelf)|water-overlay|prop-hedge)$/.test(name) || /^\w+\/(partition|checkpoint|balustrade|runner-corner|wall-bay|pilaster)$/.test(name)) return { kind: "overlay", why: "laid over a tile" };
  if (/^(cat-(spine|shelf|plaque)|door-)/.test(name)) return { kind: "overlay", why: "a box-shaped piece, trimmed to its edges" };
  return { kind: "cutout", why: "stands on the board or in a menu by itself" };
}

/** Pictures that repeat, the way they repeat, and where. The Overflow's floors are mirrored and rolled a quarter as well. */
export function tiling(sprite: string): "both" | "x" | "y" | null {
  const name = sprite.replace(/\.\w+$/, "");
  if (/^(tile-floor|carpet-path|water-overlay)/.test(name) || /^\w+\/(floor-|parquet$|partition$)/.test(name)) return "both";
  if (/^\w+\/(wall-back|wall-panel|ledge-front|runner|balustrade)$/.test(name)) return "x";
  if (/^\w+\/wall-side$/.test(name)) return "y";
  // Laid tile after tile along the carpet.
  if (/^(tile-carpet|tile-belt)$/.test(name)) return "x";
  return null;
}

export interface Finding {
  sprite: string;
  problem: string;
}

/** Everything that can be checked from names and headers: what's missing, unused, the wrong size or wrongly see-through. */
export function checkFiles(): { missing: Finding[]; orphans: Finding[]; wrong: Finding[]; unknown: string[]; count: number } {
  const have = installed();
  const { files, unknown } = referenced();
  const missing = [...files].filter(([s]) => !have.includes(s)).map(([sprite, by]) => ({ sprite, problem: `named in ${[...by].join(", ")} but not in public/sprites` }));
  const orphans = have.filter((s) => !files.has(s)).map((sprite) => ({ sprite, problem: "nothing in src, index.html or public names it" }));
  const wrong: Finding[] = [];
  for (const sprite of have) {
    let info;
    try {
      info = webpInfo(readFileSync(join(SPRITES, sprite)));
    } catch (e) {
      wrong.push({ sprite, problem: (e as Error).message });
      continue;
    }
    const want = expects(sprite);
    const say = (problem: string) => wrong.push({ sprite, problem: `${problem} (${want.why})` });
    if (want.kind === "solid" && info.alpha) say("has a transparency channel but should be solid");
    if ((want.kind === "cutout" || want.kind === "overlay") && !info.alpha) say("has no transparency but should be cut out");
    if (want.w && (info.w !== want.w || info.h !== want.h)) say(`is ${info.w}×${info.h}, should be ${want.w}×${want.h}`);
    if (want.square && info.w !== info.h) say(`is ${info.w}×${info.h}, should be square`);
    if (!want.w && Math.max(info.w, info.h) > 2048) say(`is ${info.w}×${info.h}: over 2048 px, more than some phones will load`);
  }
  return { missing, orphans, wrong, unknown, count: have.length };
}
