/**
 * Screenshots of a fixed set of boards and screens, compared with a saved set.
 *
 *   npm run screens -- save          take the set and keep it as the baseline
 *   npm run screens                  take it again and compare
 *   npm run screens -- overflow      only the shots whose name has this in it (also after "save")
 *
 * Runs its own dev server and one Chrome. The page's clock and random numbers are ours from the first line of
 * script: time stands still until a shot asks for so many frames, so every run draws the same moment. The nights
 * are bot nights saved beside the baseline and loaded again for each comparison, so a change to the game's balance
 * doesn't show up as a change to its pictures.
 *
 * To see the comparison catch something: SCREENS_HIDE=overflow/pump.webp npm run screens -- overflow (that picture
 * never arrives, so its code drawing shows).
 *
 * Baseline: .art-checks/screens/baseline, not in git (it is a few MB and belongs to one PC's Chrome and graphics
 * card). Set SCREENS_BASELINE to share one between worktrees. New shots, difference pictures (changes in red over the
 * dimmed new shot) and report.md go to .art-checks/screens/. Exits 1 if anything changed.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { BrowserContextOptions } from "playwright-core";
import { openChrome, pixelPage, serveGame } from "./art/browser.ts";
import { ROOT } from "./art/files.ts";
import { simulateRun, type RunConfig } from "./sim-core.ts";

/** Two runs of one version differ by at most 1 level here and there, so a change starts well above that. */
const TOLERANCE = 3;
/** Pixels over the tolerance before a shot counts as changed. */
const PIXELS = 12;

const DESKTOP: BrowserContextOptions = { viewport: { width: 1440, height: 900 } };
const phone = (width: number, height: number): BrowserContextOptions => ({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
/** `dev`: developer mode, for rooms a new player hasn't opened (their saves are refused otherwise). `board`: that night at wave 5; `frames`: how far into the wave (30 a second), or 0 for the break before it. */
type Shot = { name: string; size: BrowserContextOptions; board?: string; frames?: number; press?: string; dev?: boolean };
const SHOTS: Shot[] = [
  { name: "title-desktop", size: DESKTOP },
  { name: "title-phone", size: phone(390, 844) },
  { name: "catalogue-desktop", size: DESKTOP, press: "Grand Catalogue" },
  { name: "overflow-desktop-wave", size: DESKTOP, board: "overflow", frames: 210 },
  { name: "overflow-phone-upright", size: phone(390, 844), board: "overflow", frames: 0 },
  { name: "stacks-desktop-wave", size: DESKTOP, board: "stacks", frames: 210 },
  { name: "stacks-phone-sideways", size: phone(844, 390), board: "stacks", frames: 0 },
  { name: "meridian-desktop-wave", size: DESKTOP, board: "meridian", frames: 210 },
  { name: "meridian-phone-upright", size: phone(390, 844), board: "meridian", frames: 0 },
  { name: "courtyard-desktop-wave", size: DESKTOP, board: "courtyard", frames: 210, dev: true },
  { name: "basement-desktop", size: DESKTOP, board: "basement", frames: 0, dev: true },
  { name: "greathall-desktop", size: DESKTOP, board: "greathall", frames: 0, dev: true },
  { name: "halldoors-desktop", size: DESKTOP, board: "halldoors", frames: 0, dev: true },
];

const args = process.argv.slice(2);
const saving = args[0] === "save";
const only = args[saving ? 1 : 0];
const shots = SHOTS.filter((s) => !only || s.name.includes(only));
if (!shots.length) throw new Error(`no shot has "${only}" in its name: ${SHOTS.map((s) => s.name).join(", ")}`);
const HOME = join(ROOT, ".art-checks/screens");
const BASE = process.env.SCREENS_BASELINE ?? join(HOME, "baseline");
const NEW = saving ? BASE : join(HOME, "new");
const DIFF = join(HOME, "diff");
if (!saving && !existsSync(join(BASE, "nights.json"))) throw new Error(`no baseline in ${BASE}: run "npm run screens -- save" on the version to compare with`);
for (const d of [NEW, DIFF]) mkdirSync(d, { recursive: true });

/** A bot's night on this board, saved as wave 5 is about to start. */
function nightIn(map: string): string {
  let saved = "";
  const stop = new Error("saved");
  try {
    simulateRun({
      hero: "mynxi",
      difficulty: "normal",
      strategy: "human",
      night: map === "overflow" ? "overflow" : map === "courtyard" ? "siege" : map === "meridian" ? "draft" : "midnight",
      map,
      seed: 3,
      onPrep: (world, api) => {
        if (world.hud.wave < 5) return;
        saved = api.saveRun() ?? "";
        throw stop;
      },
    } as RunConfig);
  } catch (e) {
    if (e !== stop) throw e;
  }
  if (!saved) throw new Error(`the bot's night in ${map} never reached wave 5`);
  return saved;
}

/** In the page, before any of its own script: a clock that only moves when told, and the same random numbers. */
function freeze() {
  const w = window as unknown as { clock: number; left: number; reseed: () => void };
  w.clock = 1000;
  w.left = 0;
  let seed = 1;
  w.reseed = () => (seed = 777);
  w.reseed();
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const raf = window.requestAnimationFrame.bind(window);
  const cancel = window.cancelAnimationFrame.bind(window);
  performance.now = () => w.clock;
  const day = Date.UTC(2026, 0, 15, 20);
  Date.now = () => day + w.clock;
  // The page gets a frame only when a shot asks for one, each a step of the clock: dust and idle poses depend on how
  // many frames there have been, and how many fit into loading is never the same twice.
  let queue = new Map<number, FrameRequestCallback>();
  let id = 0;
  const frame = () => {
    w.left--;
    w.clock += 1000 / 30;
    const now = queue;
    queue = new Map();
    for (const f of now.values()) f(w.clock);
  };
  const tick = () => {
    if (w.left > 0) frame();
    if (w.left > 0) raf(tick);
    else setTimeout(() => raf(tick), 50);
  };
  raf(tick);
  window.requestAnimationFrame = (f) => {
    queue.set(++id, f);
    return id;
  };
  window.cancelAnimationFrame = (n) => {
    if (!queue.delete(n)) cancel(n);
  };
}

/** In the page: the running game, read from React's own refs. */
function helpers() {
  (window as unknown as Page).game = () => {
    const canvas = document.querySelector("canvas.touch-none") as unknown as Record<string, any> | null;
    const key = canvas && Object.keys(canvas).find((k) => k.startsWith("__reactFiber"));
    for (let f = key && canvas[key]; f; f = f.return)
      for (let m = f.memoizedState; m && typeof m === "object" && "next" in m; m = m.next) {
        const g = m.memoizedState?.current;
        if (g?.world && g.snapTap) return g;
      }
    return null;
  };
}
type Page = { game: () => any };

const started = Date.now();
const nightsFile = join(BASE, "nights.json");
const nights: Record<string, string> = existsSync(nightsFile) && !(saving && !only) ? JSON.parse(readFileSync(nightsFile, "utf8")) : {};
for (const s of shots) if (s.board && !nights[s.board]) nights[s.board] = nightIn(s.board);
if (saving) writeFileSync(nightsFile, JSON.stringify(nights));
console.log(`nights ready, ${((Date.now() - started) / 1000).toFixed(0)} s`);

const { url, server } = await serveGame();
const browser = await openChrome();
const lines: string[] = [];
let bad = 0;
try {
  const px = saving ? null : await pixelPage(browser);
  for (const s of shots) {
    const context = await browser.newContext({ ...s.size, reducedMotion: "no-preference" });
    const errors: string[] = [];
    try {
      await context.addInitScript(freeze);
      await context.addInitScript((dev) => {
        localStorage.setItem("melongeddon-guide", "done");
        if (dev) localStorage.setItem("melongeddon-dev", "1");
      }, s.dev ?? false);
      await context.addInitScript(helpers);
      const hide = process.env.SCREENS_HIDE;
      if (hide) await context.route(`**/sprites/${hide}`, (r) => r.abort());
      const page = await context.newPage();
      page.on("pageerror", (e) => errors.push(e.message));
      // Chrome's "network idle" is only told once a page, so what is still on its way is counted here.
      let open = 0;
      let quiet = Date.now();
      page.on("request", () => open++);
      for (const done of ["requestfinished", "requestfailed"] as const) page.on(done as "requestfinished", () => (open--, (quiet = Date.now())));
      const loaded = async () => {
        for (const until = Date.now() + 60000; open > 0 || Date.now() - quiet < 500; ) {
          if (Date.now() > until) throw new Error("still loading after a minute");
          await page.waitForTimeout(50);
        }
      };
      await page.goto(url, { timeout: 60000 });
      // A button fading to its new colour keeps real time: no fades.
      await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
      await loaded();
      const press = async (text: string | RegExp) => {
        const b = page.locator("button", { hasText: text }).first();
        await b.waitFor();
        await b.evaluate((el: HTMLElement) => el.click());
      };
      const run = (n: number) => page.evaluate((n) => ((window as unknown as { left: number }).left = n), n).then(() => page.waitForFunction(() => (window as unknown as { left: number }).left === 0, null, { timeout: 60000, polling: 50 }));
      if (s.press) await press(s.press);
      if (s.board) {
        // Phones have a Resume button, desktops don't: the game's own call does for both.
        await page.waitForFunction(() => (window as unknown as Page).game(), null, { polling: 50 });
        const took = await page.evaluate((night) => (window as unknown as Page).game().resumeRun(night), nights[s.board]);
        if (!took) throw new Error("the game refused the saved night (saves from another version?): save the baseline again");
      }
      // A few frames ask for the paintings; once they are in, the same frames from the same random numbers.
      await run(6);
      await loaded();
      await page.evaluate(() => document.fonts.ready.then(() => (window as unknown as { reseed: () => void }).reseed()));
      await run(30);
      if (s.frames) {
        await page.evaluate(() => (window as unknown as Page).game().startWave());
        await run(s.frames);
      }
      await page.waitForTimeout(300);
      await page.screenshot({ path: join(NEW, `${s.name}.png`), animations: "disabled", caret: "hide" });
    } catch (e) {
      errors.push((e as Error).message.split("\n")[0]);
    } finally {
      await context.close();
    }
    let line = `${s.name}: `;
    if (errors.length) {
      bad++;
      line += `FAILED, ${errors[0]}`;
      rmSync(join(NEW, `${s.name}.png`), { force: true });
    } else if (!px) line += "saved";
    else if (!existsSync(join(BASE, `${s.name}.png`))) {
      bad++;
      line += "not in the baseline: save it first";
    } else {
      const b64 = (dir: string) => readFileSync(join(dir, `${s.name}.png`)).toString("base64");
      const r = await px.evaluate(
        async ({ a, b, tolerance, allowed }) => {
          const p = (window as unknown as { pixels: typeof import("./art/pixels.ts") & { read: (b: string, t: string) => Promise<import("./art/pixels.ts").Pic> } }).pixels;
          const [before, after] = [await p.read(a, "image/png"), await p.read(b, "image/png")];
          if (before.w !== after.w || before.h !== after.h) return { size: `${before.w}×${before.h} before, ${after.w}×${after.h} now` };
          const { diff, ...rest } = p.compare(before, after, tolerance);
          if (rest.over <= allowed) return rest;
          const c = document.createElement("canvas");
          c.width = after.w;
          c.height = after.h;
          c.getContext("2d")!.putImageData(new ImageData(diff, after.w, after.h), 0, 0);
          return { ...rest, png: c.toDataURL("image/png").split(",")[1] };
        },
        { a: b64(BASE), b: b64(NEW), tolerance: TOLERANCE, allowed: PIXELS },
      );
      const file = join(DIFF, `${s.name}.png`);
      rmSync(file, { force: true });
      if ("size" in r) {
        bad++;
        line += `CHANGED size, ${r.size}`;
      } else if ("png" in r && r.png) {
        bad++;
        writeFileSync(file, Buffer.from(r.png, "base64"));
        line += `CHANGED, ${r.over} pixels (${(r.share * 100).toFixed(2)}%) by up to ${r.worst} levels, between ${r.box!.slice(0, 2).join(",")} and ${r.box!.slice(2).join(",")}: diff/${s.name}.png`;
      } else line += `same (largest difference ${r.worst} levels, ${r.over} pixels over ${TOLERANCE})`;
    }
    lines.push(line);
    console.log(line);
  }
} finally {
  await browser.close();
  await server.close();
}
const sum = saving ? `${shots.length - bad} of ${shots.length} saved in ${BASE}` : `${bad} of ${shots.length} changed or failed`;
console.log(`\n${sum}, ${((Date.now() - started) / 1000).toFixed(0)} s`);
if (!saving) writeFileSync(join(HOME, "report.md"), `# Screens against the baseline\n\n${sum}. Tolerance ${TOLERANCE} levels, ${PIXELS} pixels.\n\n${lines.map((l) => `- ${l}`).join("\n")}\n`);
process.exitCode = bad ? 1 : 0;
