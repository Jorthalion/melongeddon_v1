// Meridian Nexus, Division 17 (an Acquisitions room): its furniture and its closed wings, drawn in code until
// there is painted art. Desks in the Main Office, filing cabinets in the Records Archive, potion vats in the Lab,
// grey partition walls between the departments, and hazard tape over a wing that isn't open yet.
import { BOARDS, CELL, wingTiles, type Wing, type World } from "./engine";

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Which department a tile is in: the wing whose area holds it, else the Main Office. */
function zoneOf(world: World, c: number, r: number): string {
  for (const w of BOARDS[world.hud.map].wings ?? []) if (w.area.some(([c0, c1, r0, r1]) => c >= c0 && c <= c1 && r >= r0 && r <= r1)) return w.id;
  return "office";
}

/** Is this wing open? Its far door is carpet once it is. */
export function wingOpen(world: World, w: Wing): boolean {
  const [c, r] = w.corners[0];
  return world.pathCells.has(`${c},${r}`);
}

/** One piece of Division 17 furniture on a blocked tile. Returns false if this board isn't Meridian Nexus. */
export function drawMeridianShelf(ctx: CanvasRenderingContext2D, world: World, c: number, r: number): boolean {
  const board = BOARDS[world.hud.map];
  if (!board.wings) return false;
  const x = c * CELL;
  const y = r * CELL;
  // A closed wing blocks its whole floor: only its real furniture is drawn (the overlay dims the rest).
  if (!(board.shelves ?? []).some(([sc, sr]) => sc === c && sr === r)) return true;
  // The partition walls between departments (columns that hold a security door).
  const wall = board.wings.some((w) => w.corners[0][0] === c) || c === board.corners[0][0];
  if (wall) {
    ctx.fillStyle = "#3b4049";
    ctx.fillRect(x + CELL * 0.3, y, CELL * 0.4, CELL);
    ctx.fillStyle = "#555c68";
    ctx.fillRect(x + CELL * 0.3, y, CELL * 0.08, CELL);
    return true;
  }
  const zone = zoneOf(world, c, r);
  if (zone === "archive") {
    // A grey filing cabinet: three drawers with brass pulls.
    ctx.fillStyle = "#5d646e";
    box(ctx, x + 7, y + 4, CELL - 14, CELL - 8, 3);
    ctx.fill();
    ctx.strokeStyle = "#2f343b";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const dy = y + 8 + i * ((CELL - 16) / 3);
      ctx.strokeStyle = "#3d434b";
      ctx.strokeRect(x + 10, dy, CELL - 20, (CELL - 16) / 3 - 3);
      ctx.fillStyle = "#c9a45a";
      ctx.fillRect(x + CELL / 2 - 5, dy + 4, 10, 3);
    }
    return true;
  }
  if (zone === "lab") {
    // A potion vat: a steel ring with a glowing brew, bubbling.
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;
    const hue = ["120,220,140", "170,120,230", "90,200,220"][(c * 3 + r) % 3];
    ctx.fillStyle = "#4a4f57";
    ctx.beginPath();
    ctx.arc(cx, cy, CELL * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(${hue},0.85)`;
    ctx.beginPath();
    ctx.arc(cx, cy, CELL * 0.3, 0, Math.PI * 2);
    ctx.fill();
    const t = world.anim + c * 1.7 + r;
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (let i = 0; i < 2; i++) {
      const a = t * 1.3 + i * 2.5;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * CELL * 0.14, cy + Math.sin(a * 0.8) * CELL * 0.12, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#2b2f35";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, CELL * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    return true;
  }
  // The Main Office: a desk with a monitor and a stack of forms.
  ctx.fillStyle = "#6b4a32";
  box(ctx, x + 4, y + 10, CELL - 8, CELL - 20, 3);
  ctx.fill();
  ctx.fillStyle = "#23272e";
  ctx.fillRect(x + 10, y + 13, CELL * 0.38, CELL * 0.26);
  ctx.fillStyle = "rgba(120,200,255,0.55)";
  ctx.fillRect(x + 12, y + 15, CELL * 0.38 - 4, CELL * 0.26 - 4);
  ctx.fillStyle = "#e8e2d4";
  ctx.fillRect(x + CELL - 22, y + 15, 12, 15);
  return true;
}

/**
 * Over the board: each wing not open yet is dimmed under hazard tape with when it opens, and the security
 * door the fruit come in by is marked.
 */
export function drawMeridian(ctx: CanvasRenderingContext2D, world: World) {
  const board = BOARDS[world.hud.map];
  if (!board.wings) return;
  ctx.save();
  for (const w of board.wings) {
    if (wingOpen(world, w)) continue;
    const tiles = wingTiles(w).filter((k) => !world.pathCells.has(k));
    ctx.fillStyle = "rgba(10,12,18,0.62)";
    for (const k of tiles) {
      const [c, r] = k.split(",").map(Number);
      ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
    }
    // Hazard tape along the box's edges, and its name and opening wave in the middle.
    for (const [c0, c1, r0, r1] of w.area) {
      const x0 = c0 * CELL;
      const y0 = r0 * CELL;
      const wd = (c1 - c0 + 1) * CELL;
      const ht = (r1 - r0 + 1) * CELL;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, wd, ht);
      ctx.clip();
      ctx.lineWidth = 10;
      for (const [ax, ay, bx, by] of [[x0, y0 + 5, x0 + wd, y0 + 5], [x0, y0 + ht - 5, x0 + wd, y0 + ht - 5], [x0 + 5, y0, x0 + 5, y0 + ht], [x0 + wd - 5, y0, x0 + wd - 5, y0 + ht]]) {
        ctx.setLineDash([12, 12]);
        ctx.strokeStyle = "#e0b31c";
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.lineDashOffset = 12;
        ctx.strokeStyle = "#1b1b1b";
        ctx.stroke();
        ctx.lineDashOffset = 0;
      }
      ctx.restore();
      ctx.setLineDash([]);
      ctx.textAlign = "center";
      ctx.fillStyle = "#e0b31c";
      ctx.font = "700 15px 'Outfit Variable', Outfit, sans-serif";
      const name = w.name.replace(/^the /, "");
      ctx.fillText(name.toUpperCase(), x0 + wd / 2, y0 + ht / 2 - 8);
      ctx.fillStyle = "rgba(240,230,210,0.85)";
      ctx.font = "600 12px 'Outfit Variable', Outfit, sans-serif";
      ctx.fillText(`Authorized personnel only. Opens after wave ${w.from - 1}`, x0 + wd / 2, y0 + ht / 2 + 12);
    }
  }
  // The security door the fruit come in by: a steel frame with a red light.
  const [sc, sr] = world.points.length ? [Math.floor(world.points[0].x / CELL), Math.floor(world.points[0].y / CELL)] : board.corners[0];
  if (sc > 0) {
    const x = sc * CELL;
    const y = sr * CELL;
    ctx.strokeStyle = "#9aa3ad";
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
    ctx.fillStyle = `rgba(220,60,60,${0.55 + Math.sin(world.anim * 3) * 0.3})`;
    ctx.beginPath();
    ctx.arc(x + CELL / 2, y + 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
