import { fitImage, roundRect } from "./drawRoom.ts";
import { BRASS } from "./roomLibrary.ts";
import { contactShadow } from "./roomProps.ts";

/**
 * The ways in and out of the benchmark rooms (Stacks, Overflow, Meridian), as pieces drawn in code. One rule for all
 * of them: the way in is an open doorway with light falling INTO the room along the carpet; the way out is a shut door
 * that faces us, standing on a step, lit round its own frame. Told apart by shape and light, not by colour alone.
 */
type Ctx = CanvasRenderingContext2D;

/** Light from outside, falling in through a doorway in the left wall and spreading over the floor. "r,g,b". */
export function doorwayLight(ctx: Ctx, x: number, y0: number, y1: number, reach: number, color: string, a: number) {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  // Three wedges, each wider and fainter, so the edge is soft without a blur.
  for (const [spread, k] of [
    [6, 0.45],
    [16, 0.32],
    [28, 0.23],
  ] as const) {
    const g = ctx.createLinearGradient(x, 0, x + reach, 0);
    g.addColorStop(0, `rgba(${color},${(a * k).toFixed(3)})`);
    g.addColorStop(0.4, `rgba(${color},${(a * k * 0.45).toFixed(3)})`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + reach, y0 - spread);
    ctx.lineTo(x + reach, y1 + spread);
    ctx.lineTo(x, y1);
    ctx.fill();
  }
  ctx.restore();
}

export interface PierLook {
  dark: string;
  mid: string;
  light: string;
  /** The lamp on top, "r,g,b". */
  lamp: string;
}

/**
 * A square gate pier each side of the carpet with a lamp on its cap, joined across the carpet by a worn threshold: what
 * says "through here" at any size. They stand on the wall's own jambs, so no floor tile is taken up.
 */
export function gatePiers(ctx: Ctx, x: number, y0: number, y1: number, look: PierLook) {
  // The threshold: a slab with a bright nose, under the fruit's feet.
  ctx.fillStyle = "rgba(4,3,5,0.45)";
  ctx.fillRect(x - 7, y0, 11, y1 - y0);
  ctx.fillStyle = look.mid;
  ctx.fillRect(x - 7, y0, 8, y1 - y0);
  ctx.fillStyle = `rgba(${look.lamp},0.75)`;
  ctx.fillRect(x, y0, 1.4, y1 - y0);
  for (const s of [-1, 1] as const) {
    const y = s < 0 ? y0 - 8 : y1 + 8;
    contactShadow(ctx, x + 3, y + 6, 14, 11, 0.7);
    // Its front face, then the cap in two steps.
    ctx.fillStyle = "#0b0807";
    ctx.fillRect(x - 10.5, y - 10.5, 21, 25);
    ctx.fillStyle = look.dark;
    ctx.fillRect(x - 9.5, y + 6, 19, 7.5);
    const g = ctx.createLinearGradient(x - 9, y - 9, x + 9, y + 9);
    g.addColorStop(0, look.light);
    g.addColorStop(1, look.mid);
    ctx.fillStyle = g;
    ctx.fillRect(x - 9.5, y - 9.5, 19, 16);
    ctx.strokeStyle = BRASS.dark;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x - 7, y - 7.4, 14, 12);
    ctx.fillStyle = BRASS.mid;
    ctx.fillRect(x - 4.8, y - 6, 9.6, 9.2);
    ctx.fillStyle = `rgb(${look.lamp})`;
    ctx.fillRect(x - 3.4, y - 4.6, 6.8, 6.4);
    ctx.fillStyle = "#fffaf0";
    ctx.fillRect(x - 1.6, y - 3, 3.2, 3.2);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(x, y - 1, 2, x, y - 1, 30);
    glow.addColorStop(0, `rgba(${look.lamp},0.5)`);
    glow.addColorStop(1, `rgba(${look.lamp},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(x - 30, y - 31, 60, 60);
    ctx.restore();
  }
}

/** A painted door, facing us, with its own lanterns' light on it. */
export function litDoor(ctx: Ctx, img: HTMLImageElement, x: number, y: number, h: number) {
  const w = (h * img.naturalWidth) / img.naturalHeight;
  fitImage(ctx, img, x, y, w, h);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = 0.45;
  fitImage(ctx, img, x, y, w, h);
  ctx.restore();
}

export interface StepLook {
  top: string;
  face: string;
  nose: string;
}

/** The step a way out stands on: a landing and one tread below it, with light from the door lying on them. */
export function doorStep(ctx: Ctx, x: number, y: number, wide: number, look: StepLook) {
  contactShadow(ctx, x, y + 9, wide * 0.6, 11, 0.8);
  for (const [w, top, h, face] of [
    [wide + 10, 3, 5, 3],
    [wide, -4, 6, 3],
  ] as const) {
    ctx.fillStyle = "#0b0809";
    roundRect(ctx, x - w / 2 - 1, y + top - 1, w + 2, h + face + 2, 2);
    ctx.fill();
    ctx.fillStyle = look.face;
    ctx.fillRect(x - w / 2, y + top + h, w, face);
    ctx.fillStyle = look.top;
    ctx.fillRect(x - w / 2, y + top, w, h);
    ctx.fillStyle = look.nose;
    ctx.fillRect(x - w / 2, y + top + h - 1, w, 1.2);
  }
}

/** Light standing out from round a door: behind it, brightest at its edges. Drawn before the door. */
export function doorHalo(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, a: number) {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.translate(x, y);
  ctx.scale(1, h / w);
  const g = ctx.createRadialGradient(0, 0, w * 0.3, 0, 0, w);
  g.addColorStop(0, `rgba(${color},${a})`);
  g.addColorStop(0.45, `rgba(${color},${a * 0.4})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-w, -w, w * 2, w * 2);
  ctx.restore();
}

/** A lantern on a bracket, hung on a door's frame. (x, y) is the bracket's root; `s` the side it reaches to. */
export function bracketLantern(ctx: Ctx, x: number, y: number, s: -1 | 1, color: string) {
  ctx.strokeStyle = BRASS.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + s * 6, y - 5, x + s * 7, y + 1);
  ctx.stroke();
  const lx = x + s * 7;
  ctx.fillStyle = "#120b08";
  roundRect(ctx, lx - 4.6, y + 1, 9.2, 13, 2);
  ctx.fill();
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(lx - 4, y + 1.6, 8, 2.2);
  ctx.fillRect(lx - 4, y + 11, 8, 2.2);
  ctx.fillStyle = `rgb(${color})`;
  ctx.fillRect(lx - 3, y + 4, 6, 7);
  ctx.fillStyle = "#fff6dc";
  ctx.fillRect(lx - 1.2, y + 5.4, 2.4, 4.4);
  ctx.fillStyle = BRASS.dark;
  ctx.fillRect(lx - 0.4, y + 4, 0.8, 7);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const g = ctx.createRadialGradient(lx, y + 7, 1, lx, y + 7, 22);
  g.addColorStop(0, `rgba(${color},0.42)`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(lx - 22, y - 15, 44, 44);
  ctx.restore();
}
