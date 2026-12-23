/** Chrome and a private dev server for the art checks. Everything opened here is closed by `close()`. */
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";
import { createServer, type ViteDevServer } from "vite";
import { ROOT } from "./files.ts";

export const openChrome = (): Promise<Browser> => chromium.launch({ channel: "chrome" });

/** scripts/art/pixels.ts as plain JavaScript that puts its functions on `window.pixels`. */
function pixelsScript(): string {
  const js = stripTypeScriptTypes(readFileSync(join(ROOT, "scripts/art/pixels.ts"), "utf8"));
  const names = [...js.matchAll(/^export function (\w+)/gm)].map((m) => m[1]);
  return `window.pixels = (() => {\n${js.replace(/^export /gm, "")}\nreturn { ${names.join(", ")}, read: async (base64, type) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes], { type }), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(bmp, 0, 0);
    return { w: bmp.width, h: bmp.height, data: g.getImageData(0, 0, bmp.width, bmp.height).data };
  } }; })();`;
}

/** A blank page with the pixel functions in it. */
export async function pixelPage(browser: Browser): Promise<Page> {
  const page = await browser.newPage();
  await page.addScriptTag({ content: pixelsScript() });
  return page;
}

/** The game's own dev server on a free port, without the file watcher. */
export async function serveGame(): Promise<{ url: string; server: ViteDevServer }> {
  // Not strict: a worktree borrows its packages (the fonts too) from the main folder. It only answers this PC.
  const server = await createServer({ root: ROOT, logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, watch: null, fs: { strict: false } }, cacheDir: join(ROOT, ".art-checks/vite") });
  await server.listen();
  const at = server.httpServer!.address();
  if (!at || typeof at === "string") throw new Error("the dev server has no port");
  return { url: `http://127.0.0.1:${at.port}/`, server };
}
