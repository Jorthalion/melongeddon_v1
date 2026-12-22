/**
 * Screen layout: how big the interface is, and whether the game screen uses the wide layout.
 * Pure helpers (no DOM except `applyUiSize`), so they can be tested.
 */

/** Settings → Interface size. "auto" grows with big screens; the rest are fixed. */
export type UiSize = "auto" | "100" | "125" | "150";
export const UI_SIZES: Array<{ id: UiSize; label: string }> = [
  { id: "auto", label: "Auto" },
  { id: "100", label: "100%" },
  { id: "125", label: "125%" },
  { id: "150", label: "150%" },
];
export const UI_SIZE_KEY = "melongeddon-ui-size";

/** The bit of Storage this needs, so tests can pass a plain object. */
interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The saved interface size ("auto" when nothing, or something unknown, is saved). */
export function readUiSize(store: Store | null): UiSize {
  let raw: string | null = null;
  try {
    raw = store?.getItem(UI_SIZE_KEY) ?? null;
  } catch {
    raw = null;
  }
  return UI_SIZES.some((s) => s.id === raw) ? (raw as UiSize) : "auto";
}

export function writeUiSize(store: Store | null, size: UiSize) {
  try {
    store?.setItem(UI_SIZE_KEY, size);
  } catch {
    /* the setting just won't persist */
  }
}

/**
 * The root font size for a setting. Auto is `styles.css`'s clamp (16 px up to about 1440 × 900,
 * growing to about 21 px at 2560 × 1440 and 22 px beyond); the others are 16 px times the percentage.
 */
export function rootFontFor(size: UiSize): string | null {
  return size === "auto" ? null : `${(16 * Number(size)) / 100}px`;
}

/** Apply a setting to the page (Tailwind sizes are rem, so the whole interface follows). */
export function applyUiSize(size: UiSize) {
  if (typeof document === "undefined") return;
  const px = rootFontFor(size);
  if (px) document.documentElement.style.setProperty("--ui-root", px);
  else document.documentElement.style.removeProperty("--ui-root");
}

/** The auto root size (px) at a viewport, matching the clamp in `styles.css`. */
export function autoRootPx(vw: number, vh: number) {
  return Math.min(22, Math.max(16, Math.min(vw / 100, (vh * 1.6) / 100) * 0.9));
}

/** The normal layout's build bar height (Start-wave bar, tabs, cards, log), in rem. */
export const FOOTER_REM = 15.25;
/** The wide layout's columns, in rem: the build column on the left, the back room on the right. */
export const LEFT_REM = 19;
export const RIGHT_REM = 20;
/** Below this width (CSS px) the back room button and the tips leave the board for the bottom area (phones). */
export const NARROW_PX = 640;
/** Below this width (CSS px) the layout never switches: phones and small tablets. */
export const WIDE_MIN_PX = 1024;

/** The Coming up bar over the board, in both layouts (rem). */
export const BAR_REM = 2.75;
/** The wide layout's board area loses this much height to its top and bottom padding (rem). */
export const WIDE_PAD_REM = 1.5;
/** The wide layout may give a board this many CSS px narrower than the normal one and still be chosen. */
export const WIDE_SLACK_PX = 4;

/** The side layout must beat the normal board by 30% plus this much (CSS px) to be chosen. */
export const SIDE_GAIN_PX = 20;
/** The side layout's build column is LEFT_REM wide, but never more than this share of the screen (big interface sizes). */
export const SIDE_LEFT_SHARE = 0.42;
/** Touch screens (a phone on its side): a narrower build column, so the board column has room to zoom (see MelonGame). */
export const SIDE_LEFT_SHARE_TOUCH = 0.32;

/**
 * Which layout fits a `boxW` × `boxH` area (everything under the top bar, in CSS px) for a
 * `boardW` × `boardH` board (world px). It works out the board's drawn width in both layouts — the
 * normal one (the board above the build bar) and the wide one (the build bar in a left column, the
 * back room docked on the right) — and picks the wide one only if its board is at least as big
 * (within WIDE_SLACK_PX). Never on screens under WIDE_MIN_PX wide.
 *
 * Short landscape screens under WIDE_MIN_PX (a phone on its side, a small window) get the side layout:
 * the build column on the left, no back-room column (the back room stays a tab on the board). Under
 * the normal layout's build bar they had no height left for the board at all (812 × 375: a board
 * 24 px wide), so it's chosen when it draws the board at least 30% bigger (plus SIDE_GAIN_PX).
 */
export function layoutFor(boxW: number, boxH: number, boardW: number, boardH: number, remPx: number, touch = false) {
  const footer = FOOTER_REM * remPx;
  const h = Math.max(1, boxH - footer - BAR_REM * remPx);
  const scale = Math.min(boxW / boardW, h / boardH);
  const margin = (boxW - boardW * scale) / 2;
  const normalBoard = boardW * scale;
  const sideW = Math.max(1, boxW - (LEFT_REM + RIGHT_REM) * remPx);
  const sideH = Math.max(1, boxH - (WIDE_PAD_REM + BAR_REM) * remPx);
  const wideBoard = boardW * Math.min(sideW / boardW, sideH / boardH);
  const wide = boxW >= WIDE_MIN_PX && wideBoard >= normalBoard - WIDE_SLACK_PX;
  const sideLeft = Math.min(LEFT_REM * remPx, Math.round(boxW * (touch ? SIDE_LEFT_SHARE_TOUCH : SIDE_LEFT_SHARE)));
  const leftW = Math.max(1, boxW - sideLeft);
  const sideBoard = boardW * Math.min(leftW / boardW, sideH / boardH);
  const side = !wide && boxW < WIDE_MIN_PX && boxW > boxH && sideBoard >= normalBoard * 1.3 + SIDE_GAIN_PX;
  return {
    mode: wide ? ("wide" as const) : side ? ("side" as const) : ("normal" as const),
    /** Empty space each side of the board in the normal layout (CSS px). */
    margin,
    /** The board's drawn width in each layout (CSS px). */
    normalBoard,
    wideBoard,
    sideBoard,
    left: wide ? LEFT_REM * remPx : side ? sideLeft : 0,
    right: wide ? RIGHT_REM * remPx : 0,
  };
}

// --- Phones: the room fills the screen, with the controls round it (components/phone). ---

/** A touch screen whose short side is at most this (CSS px) is a phone; tablets and desktops keep the layouts above. */
export const PHONE_MAX_PX = 500;
export type PhoneMode = "portrait" | "landscape" | null;
export function phoneMode(screenW: number, screenH: number, touch: boolean): PhoneMode {
  if (!touch || screenW <= 0 || Math.min(screenW, screenH) > PHONE_MAX_PX) return null;
  return screenW > screenH ? "landscape" : "portrait";
}
/** The rails either side of the board on a phone held sideways (CSS px, without the notch). */
export function phoneRails(screenW: number) {
  return screenW < 740 ? { left: 104, right: 120 } : { left: 124, right: 140 };
}
/** The smallest thing a finger should have to hit (CSS px). */
export const TOUCH_PX = 44;
/** The close-up makes a tile about this big (CSS px). */
export const CLOSE_TILE_PX = 45;
/** How far the close-up zooms in from the whole board, whose tiles are `tilePx` now. */
export function closeUpZoom(tilePx: number) {
  return Math.max(1.2, CLOSE_TILE_PX / Math.max(1, tilePx));
}
/** A tap just off the board's edge (a thumb against a rail or the screen's side) counts as the edge tile. World px. */
export function edgeTap(x: number, y: number, w: number, h: number, reach: number) {
  const near = (v: number, size: number) => (v < 0 && v >= -reach ? 1 : v >= size && v <= size + reach ? size - 1 : v);
  return { x: near(x, w), y: near(y, h) };
}
