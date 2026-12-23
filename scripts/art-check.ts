/**
 * Checks the game's pictures.
 *
 *   npm run art                (needs Chrome, to read the pixels)
 *   npm run art -- files       names, sizes and transparency only: no browser, a second
 *
 * 1. Files: every sprite the code names exists, every sprite is named somewhere, and each is the size and kind its
 *    slot expects (scripts/art/files.ts).
 * 2. Pixels: a checkerboard painted in, opaque corners on a cutout, a pale fringe, loose specks,
 *    and holes eaten into the painting along with its background.
 * 4. Tiling: how much each repeated picture jumps where it meets itself, and how plainly the repeat shows.
 *
 * The report goes to the console and .art-checks/art-report.json, with a picture of what was flagged
 * (.art-checks/flagged.png) and of the worst repeats laid 4 × 4 (.art-checks/tiling.png). scripts/art/accepted.ts
 * lists what has been looked at: meant to be so (counted) or a known defect (listed). Exits 1 on anything else.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCEPTED, KNOWN } from "./art/accepted.ts";
import { openChrome, pixelPage } from "./art/browser.ts";
import { ROOT, SPRITES, checkFiles, expects, installed, sheets, tiling, type Finding } from "./art/files.ts";

type Pixels = typeof import("./art/pixels.ts") & { read: (base64: string, type: string) => Promise<import("./art/pixels.ts").Pic> };

const OUT = join(ROOT, ".art-checks");
/** Where a measurement becomes a finding. Set from what the sprites on dev measured on December 23 (see the notes). */
const LIMIT = {
  /** Blocks of checkerboard, 32 px each. */
  checker: 3,
  /** Of a cutout's edge. */
  fringe: 0.05,
  /** Loose bits, and small holes; in an animation strip, for each frame. */
  specks: 4,
  holes: 6,
  /** A seam: this many times the strongest line inside the picture, and at least this many brightness levels. */
  seam: 1.25,
  seamLevels: 4,
  /** Brightness levels the patches that come round once a tile stray by. */
  repeat: 6,
};

const started = Date.now();
const secs = () => ((Date.now() - started) / 1000).toFixed(1);
mkdirSync(OUT, { recursive: true });

const files = checkFiles();
const problems: Array<Finding & { check: string }> = [];
const accepted: Array<Finding & { check: string; why: string }> = [];
const known: typeof accepted = [];
const note = (check: string, sprite: string, problem: string) => {
  const why = ACCEPTED[check]?.[sprite];
  if (why) accepted.push({ check, sprite, problem, why });
  else if (KNOWN[check]?.[sprite]) known.push({ check, sprite, problem, why: KNOWN[check][sprite] });
  else problems.push({ check, sprite, problem });
};
for (const f of files.missing) note("missing", f.sprite, f.problem);
for (const f of files.orphans) note("unused", f.sprite, f.problem);
for (const f of files.wrong) note("kind", f.sprite, f.problem);
for (const f of files.unknown) note("unread", f, "a sprite name made up as the game runs that scripts/art/files.ts doesn't know");

const report: { files: number; sprites: Record<string, unknown> } = { files: files.count, sprites: {} };

if (process.argv[2] !== "files") {
  const browser = await openChrome();
  try {
    const page = await pixelPage(browser);
    const repeats: Array<{ sprite: string; score: number; seam: number; axis: string }> = [];
    const frames: Record<string, number> = {};
    for (const [s, one] of Object.entries(sheets())) frames[s] = one.frames;
    for (const sprite of installed()) {
      const kind = expects(sprite).kind;
      const axis = tiling(sprite);
      const m = await page.evaluate(
        async ({ base64, cut, axis }) => {
          const px = (window as unknown as { pixels: Pixels }).pixels;
          const p = await px.read(base64, "image/webp");
          return {
            cover: px.coverage(p),
            checker: px.checkerboard(p),
            fringe: cut ? px.fringe(p) : null,
            specks: cut ? px.specks(p) : null,
            holes: cut ? px.holes(p) : null,
            seams: axis ? px.seams(p) : null,
            repeat: axis ? px.repetition(p, axis) : null,
          };
        },
        { base64: readFileSync(join(SPRITES, sprite)).toString("base64"), cut: kind === "cutout" || kind === "overlay", axis },
      );
      report.sprites[sprite] = m;
      if (m.checker.blocks >= LIMIT.checker) note("checkerboard", sprite, `a grey checkerboard of ${m.checker.size} px squares over ${(m.checker.share * 100).toFixed(0)}% of it, from ${m.checker.x},${m.checker.y}`);
      if (kind === "cutout" && m.cover.corners === 4) note("corners", sprite, `all four corners are filled in: its background was never cut away`);
      if ((kind === "cutout" || kind === "overlay") && m.cover.opaque > 0.985) note("corners", sprite, `${(m.cover.opaque * 100).toFixed(1)}% solid: there is nothing to see through`);
      if (kind === "solid" && m.cover.opaque < 0.999) note("corners", sprite, `${((1 - m.cover.opaque) * 100).toFixed(1)}% of it lets the floor through`);
      if (m.fringe && m.fringe.share > LIMIT.fringe && m.fringe.cells >= 4) note("fringe", sprite, `a pale line on ${(m.fringe.share * 100).toFixed(0)}% of its edge, first at ${m.fringe.x},${m.fringe.y}`);
      const n = frames[sprite] ?? 1;
      if (m.holes && m.holes.count / n >= LIMIT.holes) note("holes", sprite, `${Math.round(m.holes.count / n)} small holes${n > 1 ? " a frame" : ""} eaten into it (${Math.round(m.holes.area / n)} px), the biggest at ${m.holes.x},${m.holes.y}`);
      // A pop is meant to fly apart.
      if (m.specks && !sprite.startsWith("anim/pop-") && m.specks.count / n >= LIMIT.specks) note("specks", sprite, `${m.specks.count} loose specks (${m.specks.area} px in all), the biggest ${m.specks.spots[0].n} px at ${m.specks.spots[0].x},${m.specks.spots[0].y}`);
      if (axis && m.seams && m.repeat) {
        for (const a of ["x", "y"] as const)
          if ((axis === "both" || axis === a) && m.seams[a].ratio > LIMIT.seam && m.seams[a].levels > LIMIT.seamLevels)
            note("seam", sprite, `${a === "x" ? "its left and right" : "its top and bottom"} edges don't meet: a jump of ${m.seams[a].levels.toFixed(0)} levels, ${m.seams[a].ratio.toFixed(1)}× its strongest line`);
        if (m.repeat.score > LIMIT.repeat) note("repeat", sprite, `the repeat shows: patches stray ${m.repeat.score.toFixed(1)} levels, one by ${m.repeat.spot.levels.toFixed(0)} at ${(m.repeat.spot.x * 100).toFixed(0)}%,${(m.repeat.spot.y * 100).toFixed(0)}%`);
        const seam = Math.max(axis !== "y" ? m.seams.x.ratio : 0, axis !== "x" ? m.seams.y.ratio : 0);
        repeats.push({ sprite, score: m.repeat.score, seam, axis });
      }
    }
    repeats.sort((a, b) => b.score - a.score);
    console.log("\nRepeated pictures, plainest repeat first (score in brightness levels; seam over 1.25 shows)");
    for (const r of repeats) console.log(`  ${r.score.toFixed(1).padStart(5)}  seam ${r.seam.toFixed(1).padStart(4)}  ${r.axis.padEnd(4)}  ${r.sprite}`);

    // Pictures of the findings, for a person to judge.
    const sheet = async (file: string, cells: string[]) => {
      if (!cells.length) return;
      await page.setContent(`<body style="margin:0;background:#7a3b8f;font:12px sans-serif;color:#fff"><div id="s" style="display:flex;flex-wrap:wrap;gap:8px;padding:8px;width:1500px">${cells.join("")}</div>`);
      await page.waitForFunction(() => [...document.images].every((i) => i.complete));
      await page.locator("#s").screenshot({ path: join(OUT, file) });
    };
    const data = (sprite: string) => `data:image/webp;base64,${readFileSync(join(SPRITES, sprite)).toString("base64")}`;
    const seen = [...new Set([...problems, ...known].filter((p) => ["checkerboard", "corners", "fringe", "holes", "specks"].includes(p.check)).map((p) => p.sprite))];
    await sheet("flagged.png", seen.slice(0, 40).map((s) => `<div style="width:290px"><img src="${data(s)}" style="max-width:290px;max-height:290px"><br>${s}<br>${[...problems, ...known].filter((p) => p.sprite === s).map((p) => p.check).join(", ")}</div>`));
    await sheet("tiling.png", repeats.slice(0, 12).map((r) => `<div style="width:360px"><div style="width:360px;height:${r.axis === "both" ? 360 : 90}px;background:url(${data(r.sprite)}) 0 0/${r.axis === "both" ? "90px" : r.axis === "x" ? "auto 90px" : "90px auto"}"></div>${r.sprite} ${r.score.toFixed(1)}</div>`));
  } finally {
    await browser.close();
  }
}

console.log(`\n${files.count} sprites checked in ${secs()} s: ${problems.length} new findings, ${known.length} known defects, ${accepted.length} looked at and meant to be so`);
for (const p of known) console.log(`  known ${p.check}: ${p.sprite}: ${p.problem}. ${p.why}`);
for (const p of problems) console.log(`  ${p.check.toUpperCase().padEnd(12)} ${p.sprite}: ${p.problem}`);
writeFileSync(join(OUT, "art-report.json"), JSON.stringify({ problems, known, accepted, ...report }, null, 1));
process.exitCode = problems.length ? 1 : 0;
