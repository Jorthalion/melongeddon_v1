/**
 * The phone layout, checked in a real browser with touch: no control covers a playable tile, every button is at
 * least 44 px, all six build tabs show, a tap builds on (and opens) the tile under it, a pan never builds.
 *
 *   npx vite --port 5199          (in another terminal)
 *   node --experimental-strip-types scripts/phone-check.ts [port] [room,room] [WxH,WxH]
 *
 * Needs Chrome. The nights it plays come from the bots (sim-core), saved as a phone saves them.
 */
import { chromium, type Page } from "playwright-core";
import { simulateRun, type RunConfig } from "./sim-core.ts";

const port = Number(process.argv[2] ?? 5199);
const ROOMS = (process.argv[3] ?? "stacks,overflow,meridian,annex").split(",");
type Size = { w: number; h: number; insets?: { top: number; bottom: number; left: number; right: number } };
const SIZES: Size[] = process.argv[4]
  ? process.argv[4].split(",").map((s) => ({ w: Number(s.split("x")[0]), h: Number(s.split("x")[1]) }))
  : [
      { w: 812, h: 375 },
      { w: 375, h: 812 },
      { w: 640, h: 360 },
      { w: 360, h: 640 },
      // The same phone with its notch and home bar, for a screen drawn edge to edge.
      { w: 812, h: 375, insets: { top: 0, bottom: 21, left: 47, right: 47 } },
      { w: 375, h: 812, insets: { top: 47, bottom: 34, left: 0, right: 0 } },
      // And sideways in a browser that keeps out of the notch itself and shows its address bar.
      { w: 718, h: 331 },
    ];
const WAVE = 5;

/** A night in this room, saved as wave 5 is about to start. */
function nightIn(map: string): string {
  let saved = "";
  const stop = new Error("saved");
  try {
    simulateRun({
      hero: "mynxi",
      difficulty: "normal",
      strategy: "human",
      night: map === "overflow" ? "overflow" : "draft",
      map,
      seed: 3,
      onPrep: (world, api) => {
        if (world.hud.wave < WAVE) return;
        saved = api.saveRun() ?? "";
        throw stop;
      },
    } as RunConfig);
  } catch (e) {
    if (e !== stop) throw e;
  }
  return saved;
}

const problems: string[] = [];
let checks = 0;
const ok = (good: boolean, what: string) => {
  checks++;
  if (!good) {
    problems.push(what);
    console.log("  FAIL", what);
  }
};

/** In the page: the running game and the board's place on the screen, read from React's own refs. */
function helpers() {
  const w = window as never as Record<string, unknown>;
  const refs = () => {
    const canvas = document.querySelector("canvas.touch-none")!;
    const key = Object.keys(canvas).find((k) => k.startsWith("__reactFiber"))!;
    let game: any = null;
    let view: any = null;
    for (let f = (canvas as any)[key]; f; f = f.return)
      for (let m = f.memoizedState; m && typeof m === "object" && "next" in m; m = m.next) {
        const v = m.memoizedState?.current;
        if (v?.world && v.snapTap) game = v;
        if (v && typeof v === "object" && "zoom" in v && "cx" in v) view = v;
      }
    return { game, view };
  };
  let room: Promise<any> | null = null;
  // The very copy the game runs on: vite gives an edited file a new address, and a second copy knows no rooms.
  const roomModule = () => performance.getEntriesByType("resource").map((e) => e.name).filter((n) => /\/drawRoom\.ts/.test(n)).at(-1)!;
  w.game = () => refs().game;
  w.at = async (c: number, r: number) => {
    const { roomFrame } = await (room ??= import(/* @vite-ignore */ roomModule()));
    const { game, view } = refs();
    const W = game.world;
    const f = roomFrame(W);
    const box = document.querySelector("[data-board-box]")!.getBoundingClientRect();
    const s = Math.min(box.width / (W.w + f.l + f.r), box.height / (W.h + f.t + f.b)) * view.zoom;
    const x = box.x + box.width / 2 + (f.l + c * 48 - view.cx) * s;
    const y = box.y + box.height / 2 + (f.t + r * 48 - view.cy) * s;
    return { x, y, s: 48 * s };
  };
  /** Playable tiles: open floor, and the towers on it. */
  w.floor = () => {
    const W = refs().game.world;
    const out: Array<[number, number]> = [];
    for (let r = 0; r < W.h / 48; r++)
      for (let c = 0; c < W.w / 48; c++) {
        const k = `${c},${r}`;
        if (![W.pathCells, W.vergeCells, W.shelfCells, W.trackCells].some((s: Set<string>) => s.has(k))) out.push([c, r]);
      }
    return out;
  };
  /** Playable tiles something else would take the touch from: middle and corners. */
  w.covered = async () => {
    const bad: string[] = [];
    for (const [c, r] of (w.floor as () => Array<[number, number]>)()) {
      const t = await (w.at as any)(c, r);
      for (const [u, v] of [[0.5, 0.5], [0.05, 0.05], [0.95, 0.05], [0.05, 0.95], [0.95, 0.95]]) {
        const hit = document.elementFromPoint(t.x + u * t.s, t.y + v * t.s);
        if (!hit?.matches("canvas.touch-none")) {
          bad.push(`${c},${r} by ${hit?.closest("[class]")?.tagName ?? "off screen"} "${(hit?.textContent ?? "").slice(0, 20)}"`);
          break;
        }
      }
    }
    return bad;
  };
  w.smallButtons = () =>
    [...document.querySelectorAll<HTMLElement>("[data-phone] button")]
      .filter((b) => b.checkVisibility())
      .map((b) => ({ b, q: b.getBoundingClientRect() }))
      .filter(({ q }) => q.width < 43.9 || q.height < 43.9)
      .map(({ b, q }) => `${b.getAttribute("aria-label") ?? b.textContent?.slice(0, 20)} ${q.width.toFixed(0)}×${q.height.toFixed(0)}`);
  w.tabsShown = () =>
    [...document.querySelectorAll<HTMLElement>("[data-phone] [role=tab]")].filter((t) => {
      const q = t.getBoundingClientRect();
      const hit = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2);
      return hit != null && t.contains(hit) && t.scrollWidth <= t.clientWidth + 1;
    }).length;
}

async function open(page: Page, port: number) {
  await page.goto(`http://localhost:${port}/`);
  const resume = page.getByText(/Resume wave/).first();
  await resume.waitFor();
  await page.waitForTimeout(600);
  await resume.tap();
  await page.locator("[data-phone]").waitFor();
  await page.waitForTimeout(900);
}
const run = <T>(page: Page, expr: string) => page.evaluate(expr) as Promise<T>;
const at = (page: Page, c: number, r: number) => run<{ x: number; y: number; s: number }>(page, `at(${c},${r})`);
const towers = (page: Page) => run<Array<[number, number, number]>>(page, "game().world.towers.map((t) => [Math.floor(t.x / 48), Math.floor(t.y / 48), t.id])");

const browser = await chromium.launch({ channel: "chrome" });
// If a page dies, say how: Chrome's own exit code tells a memory limit from a fault inside the browser.
const watch = await browser.newBrowserCDPSession();
await watch.send("Target.setDiscoverTargets", { discover: true });
watch.on("Target.targetCrashed", (e) => console.log(`  page died: ${e.status}, code 0x${(e.errorCode >>> 0).toString(16)}`));
try {
  for (const room of ROOMS) {
    const night = nightIn(room);
    for (const size of SIZES) {
      const tag = `${room} ${size.w}x${size.h}${size.insets ? " notch" : ""}`;
      const context = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      await context.addInitScript((s) => localStorage.setItem("melongeddon-run", s), night);
      await context.addInitScript(helpers);
      const page = await context.newPage();
      page.on("pageerror", (e) => ok(false, `${tag}: page error ${e.message}`));
      page.on("crash", () => ok(false, `${tag}: page crashed`));
      const cdp = await context.newCDPSession(page);
      if (size.insets) await cdp.send("Emulation.setSafeAreaInsetsOverride" as never, { insets: size.insets } as never);
      await open(page, port);
      const settle = () => page.waitForTimeout(250);

      const look = async (state: string) => {
        await settle();
        const bad = await run<string[]>(page, "covered()");
        ok(!bad.length, `${tag}, ${state}: ${bad.length} tiles covered (${bad.slice(0, 3).join("; ")})`);
        const small = await run<string[]>(page, "smallButtons()");
        ok(!small.length, `${tag}, ${state}: small buttons ${small.join(", ")}`);
      };
      const drag = async (x: number, y: number, dx: number, dy: number) => {
        const send = (type: string, points: object[]) => cdp.send("Input.dispatchTouchEvent" as never, { type, touchPoints: points } as never);
        await send("touchStart", [{ x, y }]);
        for (let i = 1; i <= 8; i++) await send("touchMove", [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }]);
        await send("touchEnd", []);
        await settle();
      };

      // The whole board, with each panel that can open beside it.
      await look("whole board");
      ok((await run<number>(page, "tabsShown()")) === 6, `${tag}: not all six build tabs are in view`);
      const [tc, tr] = (await towers(page))[0];
      const t0 = await at(page, tc, tr);
      const tile = t0.s;
      await page.touchscreen.tap(t0.x + t0.s / 2, t0.y + t0.s / 2);
      await look("a tower open");
      ok((await page.locator("[data-phone-inspector]").count()) === 1, `${tag}: tapping a tower did not open it`);
      await page.locator("[data-phone-inspector]").getByLabel("Close").tap();
      await page.locator("[data-coming-up]").tap();
      await look("the coming-up list");
      await page.locator("[data-phone-wave-list]").getByLabel("Close").tap();

      // A finger dragged over the board builds nothing.
      await run(page, "(game().world.hud.seeds = 99999, game().chooseBuild('melon'))");
      await settle();
      const before = (await towers(page)).length;
      const box = (await page.locator("[data-board-box]").boundingBox())!;
      const mid = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await drag(mid.x, mid.y, 40, 25);
      ok((await towers(page)).length === before, `${tag}: a drag built a tower (whole board)`);

      // The outermost open tiles on each side, built by touch: in the whole view, then close up.
      const free = async () => {
        const used = new Set((await towers(page)).map(([c, r]) => `${c},${r}`));
        const all = (await run<Array<[number, number]>>(page, "floor()")).filter(([c, r]) => !used.has(`${c},${r}`));
        const by = (f: (p: [number, number]) => number) => all.reduce((a, b) => (f(b) < f(a) ? b : a));
        return [by((p) => p[0] * 100 + p[1]), by((p) => -p[0] * 100 + p[1]), by((p) => p[1] * 100 + p[0]), by((p) => -p[1] * 100 + p[0])];
      };
      const build = async ([c, r]: [number, number], view: string) => {
        if ((await towers(page)).some(([a, b]) => a === c && b === r)) return;
        const p = await at(page, c, r);
        await page.touchscreen.tap(p.x + p.s / 2, p.y + p.s / 2);
        await settle();
        ok((await towers(page)).some(([a, b]) => a === c && b === r), `${tag}: a tap did not build on ${c},${r} (${view})`);
      };
      for (const p of await free()) await build(p, "whole board");

      await page.locator("[data-zoom]").tap();
      await settle();
      const close = (await at(page, 0, 0)).s;
      ok(close >= 44 && close <= 50, `${tag}: close-up tiles are ${close.toFixed(1)} px`);
      const count = (await towers(page)).length;
      let placed = 0;
      for (const [c, r] of await free()) {
        // Pan until the tile is clear of the controls, as a player would.
        for (let i = 0; i < 14; i++) {
          const p = await at(page, c, r);
          const over = (v: number, lo: number, hi: number) => (v < lo ? lo - v : v + p.s > hi ? hi - v - p.s : 0);
          const dx = over(p.x, box.x, box.x + box.width);
          const dy = over(p.y, box.y, box.y + box.height);
          if (Math.abs(dx) < 1 && Math.abs(dy) < 1) break;
          const step = (d: number, room: number) => (d ? Math.sign(d) * Math.min(room * 0.4, Math.abs(d) + 14) : 0);
          await drag(mid.x, mid.y, step(dx, box.width), step(dy, box.height));
        }
        ok((await towers(page)).length === count + placed, `${tag}: a pan built a tower (close up)`);
        const p = await at(page, c, r);
        const hit = await run<boolean>(page, `document.elementFromPoint(${p.x + p.s / 2}, ${p.y + p.s / 2})?.matches("canvas.touch-none") === true`);
        ok(hit, `${tag}: ${c},${r} can't be panned clear of the controls`);
        await build([c, r], "close up");
        placed++;
      }
      const last = (await towers(page)).at(-1)!;
      const lp = await at(page, last[0], last[1]);
      await page.touchscreen.tap(lp.x + lp.s / 2, lp.y + lp.s / 2);
      await settle();
      ok((await run<number | null>(page, "game().world.hud.selected")) === last[2], `${tag}: tapping a tower close up did not open it`);
      await page.locator("[data-phone-inspector]").getByLabel("Close").tap({ timeout: 2000 }).catch(() => {});
      await page.locator("[data-zoom]").tap();
      await settle();
      ok(Math.abs((await at(page, 0, 0)).s - tile) < 0.6, `${tag}: one tap did not bring the whole board back`);

      // A wave running, and turning the phone in the middle of it.
      await page.locator("[data-start-wave]").tap();
      await page.waitForTimeout(1500);
      ok((await run<string>(page, "game().world.hud.phase")) === "combat", `${tag}: the wave did not start`);
      // Held there: the wave mustn't end, and the cards come up, while the screen is being looked at.
      await run(page, "game().togglePause()");
      await look("a wave running");
      await page.setViewportSize({ width: size.h, height: size.w });
      await page.waitForTimeout(500);
      await look("turned mid-wave");
      console.log(`${tag}: tiles ${tile.toFixed(1)} px, close up ${close.toFixed(1)} px`);
      await context.close();
    }
  }
} finally {
  await browser.close();
}
console.log(`${checks} checks, ${problems.length} problems`);
process.exitCode = problems.length ? 1 : 0;
