/**
 * Which paintings each room really draws, and which slots fall back to code.
 *
 *   npm run rooms                (needs Chrome; starts and stops its own dev server)
 *   npm run rooms -- overflow    one board, with every slot listed
 *
 * Draws every board with the game's own drawWorld, at each damage stage, and notes every painting a room asks its
 * art list for and every image that reaches the canvas. For a room with a DELIVERED list:
 *   painted    delivered, loaded and drawn
 *   expected   not delivered yet, so drawn by code: fine
 *   PROBLEM    delivered but didn't load, wasn't asked for or was never drawn; or a shared painting was missing
 * A room of the shared kit (roomKit.ts) has no paintings of its own; it and the other boards are checked for images that failed to load. Report: .art-checks/rooms.json. Exits 1 on a problem.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCEPTED } from "./art/accepted.ts";
import { openChrome, serveGame } from "./art/browser.ts";
import { ROOT, roomArt } from "./art/files.ts";

const only = process.argv[2];
const started = Date.now();
const rooms = roomArt();
const { url, server } = await serveGame();
const browser = await openChrome();
try {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // A blank page on the game's own address: its modules without its app.
  await page.route("**/art-checks-blank", (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><canvas></canvas>" }));
  await page.goto(`${url}art-checks-blank`);
  const boards = await page.evaluate(async (only) => {
    const loaded: HTMLImageElement[] = [];
    const Real = window.Image;
    window.Image = class extends Real {
      constructor() {
        super();
        loaded.push(this);
      }
    } as typeof Image;
    let drawn = new Set<string>();
    const see = (img: unknown) => img instanceof HTMLImageElement && drawn.add(img.src);
    for (const proto of [CanvasRenderingContext2D.prototype, OffscreenCanvasRenderingContext2D.prototype] as CanvasRenderingContext2D[]) {
      const { drawImage, createPattern } = proto;
      proto.drawImage = function (this: CanvasRenderingContext2D, ...a: unknown[]) {
        see(a[0]);
        return (drawImage as (...a: unknown[]) => void).apply(this, a);
      } as typeof drawImage;
      proto.createPattern = function (this: CanvasRenderingContext2D, img: CanvasImageSource, how: string | null) {
        see(img);
        return createPattern.call(this, img, how);
      };
    }
    // Paths the dev server knows; TypeScript doesn't.
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { ALL_UNLOCKED, BOARDS, createWorld } = (await load("/src/game/engine.ts")) as typeof import("../src/game/engine.ts");
    const { drawWorld } = (await load("/src/game/draw.ts")) as typeof import("../src/game/draw.ts");
    const { roomScene, ready } = (await load("/src/game/drawRoom.ts")) as typeof import("../src/game/drawRoom.ts");
    const canvas = document.querySelector("canvas")!;
    const ctx = canvas.getContext("2d")!;
    const settle = async () => {
      for (let i = 0; i < 400 && loaded.some((m) => !m.complete); i++) await new Promise((r) => setTimeout(r, 50));
    };
    const out: Array<{ board: string; scene: boolean; kit: boolean; asked: Array<[string, boolean, string]>; drawn: string[]; failed: string[] }> = [];
    for (const map of Object.keys(BOARDS) as Array<keyof typeof BOARDS>) {
      if (only && map !== only) continue;
      const night = map === "overflow" ? "overflow" : map === "courtyard" ? "siege" : map === "meridian" ? "draft" : "midnight";
      const make = () => {
        // Every room open, whatever this browser has saved: as the bots start a night (sim-core.ts).
        const api = createWorld(() => {}, { meta: ALL_UNLOCKED, allTricks: true, siegeOpen: true } as Parameters<typeof createWorld>[1]);
        api.openSetup();
        api.setDifficulty("normal");
        api.chooseNight(night);
        if (night === "midnight" || night === "draft") api.chooseMap(map);
        api.chooseHero("mynxi");
        api.beginNight();
        if (api.world.hud.map !== map) throw new Error(`asked for ${map}, got ${api.world.hud.map}`);
        return api.world;
      };
      drawn = new Set();
      const asked = new Map<string, [boolean, string]>();
      const world = make();
      canvas.width = world.w;
      canvas.height = world.h;
      drawWorld(ctx, world);
      await settle();
      const scene = roomScene(world) as unknown as Record<string, unknown> | null;
      const kept = { ...scene };
      if (scene)
        for (const [name, f] of Object.entries(kept))
          if (typeof f === "function" && !["damage", "lights", "emitters", "classicShelves", "bay"].includes(name))
            scene[name] = (c: unknown, p: { art: Record<string, HTMLImageElement> }, ...rest: unknown[]) =>
              (f as (...a: unknown[]) => unknown).call(scene, c, { ...p, art: new Proxy(p.art, {
                get(from, key) {
                  const img = Reflect.get(from, key) as HTMLImageElement | undefined;
                  if (typeof key === "string") asked.set(key, [ready(img), img?.src ?? ""]);
                  return img;
                },
              }) }, ...rest);
      for (let stage = 0; stage < (kept.damage ? 6 : 1); stage++) {
        if (scene && kept.damage) scene.damage = () => stage;
        // A new world each time, so no layer comes from the cache.
        const w = make();
        for (let i = 0; i < 3; i++) {
          drawWorld(ctx, w);
          await new Promise((r) => requestAnimationFrame(r));
        }
        if (typeof kept.extension === "function") {
          const { drawRoomBeyond } = (await load("/src/game/draw.ts")) as typeof import("../src/game/draw.ts");
          drawRoomBeyond(ctx, w, { t: 200, b: 200 });
        }
      }
      // Only what was wrapped: a kit room works some of its parts out as they are asked for.
      if (scene) for (const [name, f] of Object.entries(kept)) if (typeof f === "function" && name !== "bay") scene[name] = f;
      out.push({ board: map, scene: Boolean(scene), kit: Boolean(kept.kit), asked: [...asked].map(([k, [ok, src]]) => [k, ok, src]), drawn: [...drawn], failed: loaded.filter((m) => m.complete && !m.naturalWidth).map((m) => m.src) });
    }
    return out;
  }, only);

  const name = (src: string) => src.replace(/^.*\/sprites\//, "").replace(/\?.*$/, "");
  const problems: string[] = [...errors.map((e) => `page error: ${e}`)];
  const report = boards.map((b) => {
    const room = rooms.find((r) => r.room === b.board);
    const drawn = new Set(b.drawn.map(name));
    for (const f of new Set(b.failed.map(name))) problems.push(`${b.board}: ${f} failed to load`);
    if (b.scene && !b.kit && !room) problems.push(`${b.board} has a scene but no DELIVERED list`);
    const own = (key: string) => (room && key.startsWith(`${room.prefix}:`) ? key.slice(room.prefix.length + 1) : null);
    const painted: string[] = [];
    const expected: string[] = [];
    const unused: string[] = [];
    for (const slot of room?.delivered ?? []) {
      const ask = b.asked.find(([k]) => own(k) === slot);
      const file = `${room!.dir}/${slot}.webp`;
      if (!ask && ACCEPTED.rooms[`${b.board}: ${slot}`]) unused.push(slot);
      else if (!ask) problems.push(`${b.board}: ${slot} is delivered but the room never asks for it`);
      else if (!ask[1]) problems.push(`${b.board}: ${slot} is delivered but didn't load, so the code drawing shows`);
      else if (!drawn.has(file)) problems.push(`${b.board}: ${slot} loads but is never drawn`);
      else painted.push(slot);
    }
    for (const [key, ok] of b.asked) {
      const slot = own(key);
      if (slot && !room!.delivered.includes(slot)) expected.push(slot);
      if (!slot && !ok) problems.push(`${b.board}: shared painting "${key}" isn't there, so the code drawing shows`);
    }
    const shared = b.asked.filter(([k, ok]) => !own(k) && ok).map(([k]) => k);
    return { board: b.board, scene: b.scene, kit: b.kit, painted, expected, unused, shared, drawn: [...drawn].sort() };
  });
  for (const r of report) {
    console.log(r.kit ? `${r.board}: drawn by the shared kit, ${r.drawn.length} sprites drawn` : r.scene ? `${r.board}: ${r.painted.length} slots painted, ${r.expected.length} drawn by code as expected (not delivered yet), ${r.shared.length} shared paintings` : `${r.board}: classic look, ${r.drawn.length} sprites drawn`);
    if ((r.scene && !r.kit) || only) {
      if (r.painted.length) console.log(`    painted   ${r.painted.join(", ")}`);
      if (r.expected.length) console.log(`    expected  ${r.expected.join(", ")}`);
      if (r.unused.length) console.log(`    unused    ${r.unused.join(", ")} (delivered, but this layout has no place for them)`);
      if (only) console.log(`    drawn     ${r.drawn.join(", ")}`);
    }
  }
  console.log(`\n${problems.length} problems, ${((Date.now() - started) / 1000).toFixed(1)} s`);
  for (const p of problems) console.log(`  PROBLEM ${p}`);
  mkdirSync(join(ROOT, ".art-checks"), { recursive: true });
  writeFileSync(join(ROOT, ".art-checks/rooms.json"), JSON.stringify({ problems, report }, null, 1));
  process.exitCode = problems.length ? 1 : 0;
} finally {
  await browser.close();
  await server.close();
}
