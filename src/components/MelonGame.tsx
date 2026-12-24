import { useEffect, useMemo, useRef, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { BOARDS, CELL, KEEPER_NAMES, RUN_KEY, SNAP_REACH, createWorld, stepWorld } from "@/game/engine";
import { ACHIEVEMENTS_KEY } from "@/game/achievements";
import { RUN_OWNER_KEY, asideRuns, claimRun, dropRun, keepRun, newRunToken, ownsRun, setRunAside, takeRunBack } from "@/lib/runClaim";
import { explainRefusal } from "@/lib/runRefusal";
import { canSaveProgress, foundDamage } from "@/lib/saves";
import { coarsePointer } from "@/lib/inputMode";
import { drop, load, save } from "@/lib/storage";
import { drawRoomBeyond, drawWorld } from "@/game/draw";
import { feedbackAsked, setPrototypes } from "@/game/drawFeedback";
import { roomFrame, setPhoneBoard } from "@/game/drawRoom";
import { isMusicOn, isMuted, playSfx, setMusicDucked, setMusicPhase, setMusicOn, setMuted, tone, unlockAudio } from "@/game/audio";
import { useHotkeys } from "@/components/hotkeys";
import { TipFit, TipOpen, Tips } from "@/components/TutorialHint";

import { MynxiTutor } from "@/components/MynxiTutor";
import { canInstall, isDesktopApp, onInstallChange, promptInstall } from "@/lib/install";
import { BRASS, brassLook } from "@/components/brass";
import { BuildFooter, ChosenTower, GameHeader } from "@/components/GameHUD";
import { CardOverlay } from "@/components/CardPicker";
import { BackRoomTab } from "@/components/Shop";
import { PauseMenu } from "@/components/PauseMenu";
import { CheckoutPanel } from "@/components/CheckoutCard";
import { GrandCatalogue } from "@/components/GrandCatalogue";
import { ROOM_JOKE, RoomScreen, SIEGE_JOKE } from "@/components/RoomScreen";
import { SettingsPanel } from "@/components/SettingsPanel";
import { SetupScreen } from "@/components/SetupScreen";
import { TitleScreen, type TitleNotice } from "@/components/TitleScreen";
import { setupSummary } from "@/components/ui";
import { NARROW_PX, closeUpZoom, edgeTap, layoutFor, phoneMode, phoneRails, type PhoneMode } from "@/lib/layout";
import { PHONE_TOP_ROW, PhoneBottom, PhoneLeftRail, PhoneRightRail, PhoneTop, type PhoneHudProps } from "@/components/phone/PhoneHud";
import { EnemyCard, type EnemyHover } from "@/components/EnemyCard";
import { useCatalogueRequest } from "@/components/catalogueLink";
import { ComingUpBar } from "@/components/ComingUpBar";
import { MenuButton, MenuCard } from "@/components/ui";

/** Largest uniform scale that fits the board in a w×h box, plus the offset that centers it (CSS px). */
function fitBoard(w: number, h: number, bw: number, bh: number) {
  const scale = Math.max(0.0001, Math.min(w / bw, h / bh));
  return { scale, x: (w - bw * scale) / 2, y: (h - bh * scale) / 2 };
}

/**
 * What the canvas shows: the board plus a room's walls round it (drawRoom.ts; none for most boards). Fitting,
 * zoom and panning work in this area's coordinates, whose origin is the frame's top-left corner, so the board
 * itself sits at (f.l, f.t); world coordinates are unchanged.
 */
function viewArea(world: { w: number; h: number; hud: { map: string } }) {
  const f = roomFrame(world as never);
  return { f, w: world.w + f.l + f.r, h: world.h + f.t + f.b };
}

/** Touch screens can zoom the board (pinch, or the zoom button): this far in at most. */
const MAX_ZOOM = 3;
/** The zoom button goes at least this far in (or far enough to fill the board's box, if that's more). */
const ZOOM_STEP = 1.8;
/** Touch screens draw the board at most this many backing pixels per CSS px (see the frame loop). */
const TOUCH_DPR = 2;
/** A touch that moves further than this (CSS px) is a pan, not a tap. */
const TAP_SLOP = 10;
/** Phones, zoomed in: the board pans this far past its own edge (CSS px), so an edge tile comes clear of the controls. */
const PAN_PAST = 28;

/** Zoom that fills the w×h box (one side of the board then runs off and pans). */
function fillZoom(w: number, h: number, bw: number, bh: number) {
  return Math.max(w / bw, h / bh) / Math.min(w / bw, h / bh);
}

/**
 * The board in its box at a zoom (1 = the whole board, as fitBoard) looking at world point (cx, cy).
 * A side that fits stays centred; a side that runs over is clamped so the board never leaves a gap.
 * Writes the clamped centre back into `view`. `past`: how far (CSS px) a side that runs over may pan past its edge.
 */
function boardView(w: number, h: number, bw: number, bh: number, view: { zoom: number; cx: number; cy: number }, past = 0) {
  const base = fitBoard(w, h, bw, bh);
  const zoom = Math.min(MAX_ZOOM, Math.max(1, view.zoom));
  const scale = base.scale * zoom;
  const axis = (box: number, size: number, c: number) => {
    const drawn = size * scale;
    if (drawn <= box + 0.5) return { off: (box - drawn) / 2, c: size / 2 };
    const half = box / 2 / scale;
    const extra = past / scale;
    const cc = Math.min(size - half + extra, Math.max(half - extra, c));
    return { off: box / 2 - cc * scale, c: cc };
  };
  const ax = axis(w, bw, view.cx);
  const ay = axis(h, bh, view.cy);
  view.zoom = zoom;
  view.cx = ax.c;
  view.cy = ay.c;
  return { scale, x: ax.off, y: ay.off };
}

/**
 * The part of the canvas the board is fitted into (CSS px, from the canvas's corner). The whole canvas, except on
 * a phone, where the room is painted behind the controls and the board keeps to the space between them (`clear`).
 */
function boardBox(canvas: HTMLCanvasElement, clear: HTMLElement | null) {
  const c = canvas.getBoundingClientRect();
  if (!clear) return { left: c.left, top: c.top, l: 0, t: 0, w: c.width, h: c.height, canvasW: c.width, canvasH: c.height };
  const b = clear.getBoundingClientRect();
  return { left: c.left, top: c.top, l: b.left - c.left, t: b.top - c.top, w: b.width, h: b.height, canvasW: c.width, canvasH: c.height };
}

const phase0 = (p: string) => p === "coldopen";

/** The save slot for the night in play, through storage helpers that never throw. */
const runStore = { getItem: load, setItem: save, removeItem: drop };
/** Saves another tab may write that this one should take in (see api.syncProgress). */
const PROGRESS_SYNC_KEYS: Array<string | null> = ["melongeddon-keepers", "melongeddon-meta", ACHIEVEMENTS_KEY, "melongeddon-best-wave", "melongeddon-endless-best"];

export function MelonGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** The board's own box; on a phone (phoneRef) the canvas is bigger than this. */
  const clearRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<PhoneMode>(null);
  const boardBoxNow = (canvas: HTMLCanvasElement) => boardBox(canvas, phoneRef.current ? clearRef.current : null);
  const viewNow = (box: { w: number; h: number }) => {
    const area = viewArea(worldRef.current!.world);
    return { area, view: boardView(box.w, box.h, area.w, area.h, viewRef.current, phoneRef.current ? PAN_PAST : 0) };
  };
  /** Touch zoom: 1 is the whole board; cx, cy the world point in the middle of the box. */
  const viewRef = useRef({ zoom: 1, cx: 0, cy: 0 });
  const [zoomed, setZoomed] = useState(false);
  /** The canvas box (CSS px), for the zoom button. */
  const [canvasBox, setCanvasBox] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const watch = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setCanvasBox((b) => (Math.abs(b.width - r.width) < 1 && Math.abs(b.height - r.height) < 1 ? b : { width: r.width, height: r.height }));
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  /** Touches on the board: where each finger is, and how the gesture started. */
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<{ tap: boolean; sx: number; sy: number; pinch: { d: number; zoom: number; wx: number; wy: number } | null; pan: { x: number; y: number } | null } | null>(null);
  const worldRef = useRef<ReturnType<typeof createWorld> | null>(null);
  const notifyRef = useRef<() => void>(() => {});
  const [, setTick] = useState(0);
  const [muted, setMutedUi] = useState(isMuted);
  const [music, setMusicUi] = useState(isMusicOn);
  const [installable, setInstallable] = useState(canInstall);
  useEffect(() => onInstallChange(() => setInstallable(canInstall())), []);
  const leftSeen = useRef(-1);
  /** The fruit under the mouse (hover card). */
  const [foe, setFoe] = useState<EnemyHover | null>(null);
  /** Everything under the top bar: measured to pick the normal or the wide layout. */
  const bodyRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0, rem: 16, sw: 0, sh: 0 });
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const sw = window.innerWidth;
      const sh = window.innerHeight;
      setBox((b) => (b.w === rect.width && b.h === rect.height && b.rem === rem && b.sw === sw && b.sh === sh ? b : { w: rect.width, h: rect.height, rem, sw, sh }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    watch.observe(document.documentElement);
    return () => watch.disconnect();
  }, []);

  if (!worldRef.current) {
    worldRef.current = createWorld(() => notifyRef.current());
  }
  const api = worldRef.current;
  notifyRef.current = () => setTick((n) => n + 1);
  const hud = api.world.hud;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const touchScreen = coarsePointer();
    // Drawing prototypes (drawFeedback.ts): `?feedback=calm` while developer mode is on; off otherwise.
    const asked = feedbackAsked(window.location.search);
    let last = performance.now();
    let acc = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (api.world.hud.paused) {
        acc = 0;
      } else {
        acc += dt * api.world.hud.speed;
        let steps = 0;
        while (acc >= 1 / 60 && steps < 12) {
          stepWorld(api.world, 1 / 60);
          acc -= 1 / 60;
          steps += 1;
        }
      }
      const sfx = api.world.sfx;
      if (sfx.length) {
        for (const cue of sfx) playSfx(cue);
        sfx.length = 0;
      }
      const hud = api.world.hud;
      setMusicPhase(hud.phase, { wave: hud.wave, waveCount: hud.night === "endless" ? 0 : hud.waveCount });
      setMusicDucked(!!hud.menu);
      const at = boardBoxNow(canvas);
      const rect = { width: at.canvasW, height: at.canvasH };
      // The backing store follows the board's real on-screen size, so sprites stay sharp on 4K screens
      // (capped at about 4096 px wide for performance).
      // Touch screens cap it at 2: phones report 2.6-4.5, and drawing a 412 px board 1080+ px wide every frame
      // halved the frame rate on a mid-range phone for detail nobody can see at that size.
      const dpr = Math.max(0.5, Math.min(window.devicePixelRatio || 1, touchScreen ? TOUCH_DPR : Infinity, 4096 / Math.max(1, rect.width)));
      const bw = Math.max(1, Math.round(rect.width * dpr));
      const bh = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      // Clear the whole canvas, then draw the board at one uniform scale,
      // centered, so it never stretches on screens that aren't 16:10.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#140e12";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // A phone being turned leaves the board no room for a frame or two, until the layout follows: nothing to draw.
      if (phoneRef.current && (at.w < 40 || at.h < 40)) {
        raf = requestAnimationFrame(frame);
        return;
      }
      const { area, view } = viewNow(at);
      ctx.setTransform(view.scale * dpr, 0, 0, view.scale * dpr, (at.l + view.x) * dpr, (at.t + view.y) * dpr);
      ctx.translate(area.f.l, area.f.t);
      // A phone shows that space behind its controls, so there a room that paints nothing of its own gets a plain wall.
      // A room carries on into the space above and below the board (portrait phones); the board itself is untouched.
      const spareTop = (at.t + view.y) / view.scale;
      const spareBottom = (rect.height - at.t - view.y) / view.scale - area.h;
      if (spareTop > 1 || spareBottom > 1) drawRoomBeyond(ctx, api.world, { t: Math.max(0, spareTop), b: Math.max(0, spareBottom) }, phoneRef.current != null);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-area.f.l, -area.f.t, area.w, area.h);
      ctx.clip();
      setPrototypes(api.world.hud.dev ? asked : [], api.statsOf);
      drawWorld(ctx, api.world);
      ctx.restore();
      if (api.world.hud.left !== leftSeen.current) {
        leftSeen.current = api.world.hud.left;
        setTick((n) => n + 1);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  const toWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const at = boardBoxNow(canvas);
    const { area, view } = viewNow(at);
    return {
      x: (clientX - at.left - at.l - view.x) / view.scale - area.f.l,
      y: (clientY - at.top - at.t - view.y) / view.scale - area.f.t,
    };
  };
  /** Where a finger's tap lands: a hair off the board's edge is the edge tile, then the nearest tile it can use. */
  const tapAt = (clientX: number, clientY: number) => {
    const p = toWorld(clientX, clientY);
    const e = phoneRef.current ? edgeTap(p.x, p.y, api.world.w, api.world.h, SNAP_REACH * CELL) : p;
    return api.snapTap(e.x, e.y);
  };

  // Touch on the board. A tap acts when the finger lifts, on the nearest tile it can use (api.snapTap), so a
  // thumb a little off a 20 px tile still lands. Two fingers pinch the board bigger; one finger pans it while zoomed.
  const setZoom = (zoom: number) => {
    const z = Math.min(MAX_ZOOM, Math.max(1, zoom));
    // A hair over 1 is the whole board: no zoom is ever left on without the button to undo it.
    viewRef.current.zoom = z > 1.01 ? z : 1;
    setZoomed(z > 1.01);
  };
  const touchDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...touches.current.values()];
    if (pts.length === 1) {
      gestureRef.current = { tap: true, sx: e.clientX, sy: e.clientY, pinch: null, pan: null };
      // Show where it would go (the build ghost and its reach) while the finger is down.
      const at = tapAt(e.clientX, e.clientY);
      api.pointer(at.x, at.y, "move");
    } else if (pts.length === 2 && gestureRef.current) {
      const [a, b] = pts;
      const mid = toWorld((a.x + b.x) / 2, (a.y + b.y) / 2);
      gestureRef.current.tap = false;
      gestureRef.current.pan = null;
      gestureRef.current.pinch = { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), zoom: viewRef.current.zoom, wx: mid.x, wy: mid.y };
    }
  };
  const touchMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gestureRef.current;
    if (!g || !touches.current.has(e.pointerId)) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...touches.current.values()];
    const at = boardBoxNow(e.currentTarget);
    if (g.pinch && pts.length >= 2) {
      const [a, b] = pts;
      setZoom(g.pinch.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / g.pinch.d));
      // Keep the world point that started under the fingers there.
      const area = viewArea(api.world);
      const base = fitBoard(at.w, at.h, area.w, area.h);
      const scale = base.scale * viewRef.current.zoom;
      const mx = (a.x + b.x) / 2 - at.left - at.l;
      const my = (a.y + b.y) / 2 - at.top - at.t;
      viewRef.current.cx = g.pinch.wx + area.f.l + (at.w / 2 - mx) / scale;
      viewRef.current.cy = g.pinch.wy + area.f.t + (at.h / 2 - my) / scale;
      return;
    }
    if (g.tap && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > TAP_SLOP) {
      g.tap = false;
      if (viewRef.current.zoom > 1.01) g.pan = { x: e.clientX, y: e.clientY };
    }
    if (g.pan) {
      const area = viewArea(api.world);
      const scale = fitBoard(at.w, at.h, area.w, area.h).scale * viewRef.current.zoom;
      viewRef.current.cx -= (e.clientX - g.pan.x) / scale;
      viewRef.current.cy -= (e.clientY - g.pan.y) / scale;
      g.pan = { x: e.clientX, y: e.clientY };
      return;
    }
    if (g.tap) {
      const at = tapAt(e.clientX, e.clientY);
      api.pointer(at.x, at.y, "move");
    }
  };
  const touchUp = (e: React.PointerEvent<HTMLCanvasElement>, lifted: boolean) => {
    if (!touches.current.delete(e.pointerId)) return;
    const g = gestureRef.current;
    if (touches.current.size > 0) {
      // One finger of a pinch lifted: the other one pans from here (no tap).
      if (g) {
        g.pinch = null;
        const [rest] = [...touches.current.values()];
        g.pan = viewRef.current.zoom > 1.01 ? { x: rest.x, y: rest.y } : null;
      }
      return;
    }
    gestureRef.current = null;
    if (!lifted || !g?.tap) return;
    const at = tapAt(e.clientX, e.clientY);
    api.pointer(at.x, at.y, "down");
    tone(240, 0.06, "square", 0.03);
  };

  const gesture = () => {
    unlockAudio();
    tone(180, 0.05, "triangle", 0.03);
  };

  const toggleMute = () => {
    const next = !isMuted();
    setMuted(next);
    setMutedUi(next);
    if (!next) gesture();
  };
  const toggleMusic = () => {
    gesture();
    const next = !isMusicOn();
    setMusicOn(next);
    setMusicUi(next);
  };

  useHotkeys(api, { onGesture: gesture, onMute: toggleMute });

  // Closing or reloading the tab mid-run asks first.
  useEffect(() => {
    const p = hud.phase;
    const live = p !== "coldopen" && p !== "select" && p !== "poster" && p !== "victory" && p !== "defeat";
    if (!live) return;
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [hud.phase]);

  // Phones: keep the night in play, so a reload (or the phone dropping the tab while another app is open)
  // doesn't lose it. Saved at every new wave or card and whenever the page is hidden; dropped when the night
  // ends or another one starts. Desktop keeps its leave prompt instead.
  // Two tabs share the one save: the tab playing a night owns it (lib/runClaim.ts). If another tab resumes
  // it (or starts a night), this one stops saving and says so, so it can't put an older night back.
  const [savedRun, setSavedRun] = useState(() => (coarsePointer() ? load(RUN_KEY) : null));
  /** This tab's claim on the save slot for the night in play (null: no night claimed yet). */
  const runToken = useRef<string | null>(null);
  /** The night in play here was taken over by another tab: this tab no longer saves it. */
  const [runElsewhere, setRunElsewhere] = useState(false);
  /** The notice saying so is showing (the player can close it and play on, unsaved). */
  const [elsewhereNote, setElsewhereNote] = useState(false);
  const elsewhereRef = useRef(false);
  const goneElsewhere = () => {
    if (elsewhereRef.current) return;
    elsewhereRef.current = true;
    setRunElsewhere(true);
    setElsewhereNote(true);
    if (api.world.hud.phase === "combat" && !api.world.hud.paused) api.togglePause();
  };
  /** The night in the slot that the Title said can't be resumed: whoever takes the slot sets it aside first. */
  const refusedRun = useRef<string | null>(null);
  const takeSlot = () => {
    const there = load(RUN_KEY);
    if (there && there === refusedRun.current) setRunAside(runStore, there);
    refusedRun.current = null;
    runToken.current = newRunToken();
    claimRun(runStore, runToken.current);
  };
  /** Save the night in play, if this tab still owns the slot (claiming it for a night just started). */
  const keepNight = useRef(() => {});
  keepNight.current = () => {
    // A newer version's saves are left alone, its night too.
    if (!coarsePointer() || elsewhereRef.current || !canSaveProgress()) return;
    const raw = api.saveRun();
    if (!raw) return;
    if (!runToken.current) takeSlot();
    if (!keepRun(runStore, runToken.current, raw)) goneElsewhere();
  };
  const lastPhase = useRef(hud.phase);
  useEffect(() => {
    if (!coarsePointer()) return;
    const p = hud.phase;
    const was = lastPhase.current;
    lastPhase.current = p;
    const over = p === "victory" || p === "defeat" || p === "poster" || p === "select" || (p === "coldopen" && was !== "coldopen");
    if (over) {
      dropRun(runStore, runToken.current);
      runToken.current = null;
      elsewhereRef.current = false;
      setRunElsewhere(false);
      // The slot may hold another tab's night.
      setSavedRun(load(RUN_KEY));
      return;
    }
    keepNight.current();
  }, [hud.phase, hud.wave, api]);
  useEffect(() => {
    if (!coarsePointer()) return;
    const keep = () => keepNight.current();
    const onHide = () => {
      if (document.visibilityState === "hidden") keep();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", keep);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", keep);
    };
  }, [api]);
  // Another tab wrote a save: take in its progress (XP, stats, rooms), show its night on the Title, and stop
  // saving here if it took over this tab's night.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.storageArea && e.storageArea !== window.localStorage) return;
      if (e.key === null || PROGRESS_SYNC_KEYS.includes(e.key)) api.syncProgress();
      if (!coarsePointer()) return;
      if (e.key === null || e.key === RUN_KEY) setSavedRun(load(RUN_KEY));
      if ((e.key === null || e.key === RUN_OWNER_KEY) && runToken.current && !ownsRun(runStore, runToken.current)) goneElsewhere();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [api]);
  // Checked like Resume checks it (api.runInfo). A save this game would refuse shows why instead of a Resume button
  // and stays where it is; one set aside earlier is offered again once a version can read it.
  const atTitle = phase0(hud.phase);
  const locked = atTitle && !canSaveProgress();
  const resumable = useMemo(() => {
    if (!atTitle || locked || !coarsePointer()) return null;
    for (const raw of [savedRun, ...asideRuns(runStore)]) {
      const info = api.runInfo(raw);
      if (raw && info) return { ...info, raw };
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedRun, atTitle, locked, hud.keepers, hud.rooms, api]);
  const refused = useMemo(
    () => (atTitle && !locked && savedRun && !api.runInfo(savedRun) ? explainRefusal(savedRun, api.runCheck(savedRun)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [savedRun, atTitle, locked, hud.keepers, hud.rooms, api],
  );
  if (atTitle) refusedRun.current = refused ? savedRun : null;
  const [damageSeen, setDamageSeen] = useState(false);
  const notices: TitleNotice[] = [];
  if (locked)
    notices.push({
      id: "newer",
      title: "Saved by a newer version",
      body: `This copy of the game is older than your saves. You can play, but nothing will be saved, and nothing already saved${load(RUN_KEY) ? " (your night in play too)" : ""} will be changed. To carry on, ${isDesktopApp() ? "install the latest version." : "close every tab of the game and open it again, so it can update."}`,
    });
  if (refused)
    notices.push({
      id: "night",
      title: "Your saved night can't be resumed",
      body: `${refused} Your keepers, rooms, achievements and other progress are safe. The night stays saved: start a new one and it's set aside, in case a later version can read it.`,
      action: {
        label: "Set it aside now",
        onClick: () => {
          gesture();
          const there = load(RUN_KEY);
          if (there && there === savedRun && setRunAside(runStore, there)) {
            drop(RUN_KEY);
            drop(RUN_OWNER_KEY);
          }
          setSavedRun(load(RUN_KEY));
        },
      },
    });
  if (!locked && !damageSeen && foundDamage())
    notices.push({
      id: "damaged",
      title: "Some saves were damaged",
      body: "Part of what was saved couldn't be read. Everything that could be is still here, and a copy of the damaged part is kept on this device.",
      action: {
        label: "Got it",
        onClick: () => {
          gesture();
          setDamageSeen(true);
        },
      },
    });

  // Browser / phone Back steps back one screen instead of leaving the site. Away from the Title
  // the page keeps one extra history entry; each Back uses it up, does the in-game back step,
  // and puts it back unless that step reached the Title.
  const historyGuard = useRef(false);
  const skipPop = useRef(false);
  useEffect(() => {
    const away = hud.phase !== "coldopen";
    if (away && !historyGuard.current) {
      window.history.pushState({ melongeddon: true }, "");
      historyGuard.current = true;
    } else if (!away && historyGuard.current) {
      // Reached the Title with a button: drop the spare entry so Back leaves the site as usual.
      historyGuard.current = false;
      skipPop.current = true;
      window.history.back();
    }
  }, [hud.phase]);
  useEffect(() => {
    const onPop = () => {
      if (skipPop.current) {
        skipPop.current = false;
        return;
      }
      historyGuard.current = false;
      const h = api.world.hud;
      if (h.phase === "select" && h.setupPage === "night") api.setupPage("who");
      else if (h.phase === "select") api.backToTitle();
      else if (h.phase === "poster") api.backToSetup();
      else if (h.phase === "victory" || h.phase === "defeat") {
        /* end cards: Back does nothing, so unlocks aren't skipped by accident */
      } else if (h.menu === "settings") api.menuSettings(false);
      else if (h.menu) api.closeMenu();
      else if (h.workshop != null) api.closeShop();
      else api.openMenu();
      if (api.world.hud.phase !== "coldopen") {
        window.history.pushState({ melongeddon: true }, "");
        historyGuard.current = true;
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [api]);

  const phase = hud.phase;
  // Every night (new, restarted or resumed) starts on one of these screens: it begins with the whole board in view.
  useEffect(() => {
    if (phase !== "coldopen" && phase !== "select" && phase !== "poster") return;
    touches.current.clear();
    gestureRef.current = null;
    viewRef.current.zoom = 1;
    setZoomed(false);
  }, [phase]);
  const coarse = coarsePointer();
  /** Phones: the coming-up list is open in the build area. */
  const [waveOpen, setWaveOpen] = useState(false);
  /** Phones on their side: a tip waits in the left rail by name, and opens over the board's space to be read. */
  const [tipOpen, setTipOpen] = useState(false);
  /** How much bigger the tiles get when the board fills its box (the zoom button's step). */
  const area = viewArea(api.world);
  const fillGain = canvasBox.width > 0 && canvasBox.height > 0 ? fillZoom(canvasBox.width, canvasBox.height, area.w, area.h) : 1;
  const showPlace = phase === "prep" || phase === "combat";
  /** The keeper is also set on Setup now, so "in a run" is decided by phase. */
  const inRun = hud.hero != null && phase !== "coldopen" && phase !== "select";
  const menuable = inRun && phase !== "poster" && phase !== "victory" && phase !== "defeat";
  const runLive = menuable;
  // The Grand Catalogue, opened from anything locked (any screen). During a wave it holds the board still.
  const [catalogueAt, closeCatalogue] = useCatalogueRequest();
  const heldForCatalogue = useRef(false);
  useEffect(() => {
    if (catalogueAt && api.world.hud.phase === "combat" && !api.world.hud.paused) {
      api.togglePause();
      heldForCatalogue.current = true;
    } else if (!catalogueAt && heldForCatalogue.current) {
      heldForCatalogue.current = false;
      if (api.world.hud.paused) api.togglePause();
    }
  }, [catalogueAt, api]);
  // Phones, in a night: the room fills the screen with the controls round it (components/phone); nothing below applies.
  const phone = inRun && phase !== "poster" ? phoneMode(box.sw, box.sh, coarse) : null;
  phoneRef.current = phone;
  setPhoneBoard(phoneMode(box.sw, box.sh, coarse) != null); // also under the poster, so the room is painted once
  const rails = phoneRails(box.sw);
  /** Mynxi's box in its low form: where her full one would squeeze the board. */
  const tutorBar = phone === "landscape" || (phone === "portrait" && box.sh < 760);
  // Wide screens: the build bar becomes a left column and the back room docks on the right.
  const layout = layoutFor(box.w, box.h, area.w, area.h, box.rem, coarse);
  const wide = layout.mode === "wide" && showPlace && !phone;
  /** Short landscape screens (a phone on its side): the build column on the left, the back room stays a tab on the board. */
  const side = layout.mode === "side" && showPlace && !phone;
  /** The build bar is a left column (wide and side layouts). */
  const column = wide || side;
  /** Phones: the back room button and the tips go in the bottom area, off the board. */
  const narrow = !column && !phone && box.w < NARROW_PX;
  /** Mynxi's tutorial: above the board and any card (never over them), hidden under the pause menu. */
  const tutorOn = phase !== "coldopen" && phase !== "select" && phase !== "poster" && !hud.menu;
  // The tips have one place, never over the board or the Coming up bar (see TipCard).
  const tipDock = (where: string, fit: "full" | "line" | "button") => (
    <TipOpen.Provider value={setTipOpen}>
    <TipFit.Provider value={fit}>
      <div data-tip-dock={where} data-brass className={`relative z-20 flex shrink-0 flex-col gap-1.5 empty:hidden ${where === "side" ? "pb-2 phoneland:[&>[data-tip]~[data-tip]]:hidden" : where === "rail" ? "col-span-2 [[data-objection]+&]:col-span-1 [&>[data-tip]]:min-h-11 [&>[data-tip]~[data-tip]]:hidden" : where === "bottom" ? "px-3 pt-1.5" : "pb-1.5"}`}>
        <Tips api={api} tutorial={!hud.tutorial && !hud.guide} />
      </div>
    </TipFit.Provider>
    </TipOpen.Provider>
  );

  const toggleZoom = () => {
    gesture();
    if (zoomed) return setZoom(1);
    // In on the open tower, or the middle of the towers (a phone; a room can have shut wings with nothing to do in
    // them), or the middle of the board.
    const towers = phone ? api.world.towers : [];
    const open = towers.filter((t) => t.id === hud.selected);
    const near = open.length ? open : towers;
    const mid = (of: (t: (typeof towers)[number]) => number, or: number) => (near.length ? near.reduce((n, t) => n + of(t), 0) / near.length : or);
    viewRef.current.cx = mid((t) => t.x + area.f.l, area.w / 2);
    viewRef.current.cy = mid((t) => t.y + area.f.t, area.h / 2);
    const canvas = canvasRef.current;
    if (phone && canvas) {
      const at = boardBoxNow(canvas);
      setZoom(closeUpZoom(fitBoard(at.w, at.h, area.w, area.h).scale * CELL));
    } else setZoom(Math.max(ZOOM_STEP, fillGain));
  };
  const phoneHud: PhoneHudProps = { api, onGesture: gesture, zoomed, onZoom: toggleZoom, waveOpen, setWaveOpen };

  // Touch: the zoom button sits at the end of the build bar's tab row, off the board. A touch laptop (its main
  // pointer is the mouse) can pinch too, so it gets the button whenever the board is zoomed: the mouse's way back.
  const zoomButton = showPlace && !hud.menu && (coarse || zoomed) ? (
          <button
            type="button"
            aria-label={zoomed ? "Show the whole board" : "Zoom the board in"}
            aria-pressed={zoomed}
            data-brass
            className={`${zoomed ? BRASS.buttonOn : BRASS.button} grid size-7 touch:size-11 shrink-0 place-items-center rounded-lg border border-line/70 text-parchment`}
            onClick={toggleZoom}
          >
            {zoomed ? <ZoomOut className="size-5" aria-hidden="true" /> : <ZoomIn className="size-5" aria-hidden="true" />}
          </button>
  ) : null;

  return (
    <main data-phone={phone ?? undefined} {...brassLook(api.world, inRun)} className="relative flex h-dvh flex-col bg-ink text-parchment">
      {phone ? null : (
      <GameHeader
        api={api}
        inRun={inRun}
        showPlace={showPlace}
        menuable={menuable}
        muted={muted}
        onMute={toggleMute}
        onGesture={gesture}
        wide={wide}
      />
      )}

      <div ref={bodyRef} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1">
      {phone === "landscape" ? <PhoneLeftRail {...phoneHud} width={rails.left} tips={showPlace && !tipOpen ? tipDock("rail", "button") : null} /> : column ? (
        <aside aria-label="Build" data-brass className="b-rail flex min-h-0 shrink-0 flex-col" style={{ width: layout.left }}>
          {/* Short landscape screens: Mynxi's box heads the build column, so the board keeps all its height. */}
          {side && tutorOn ? <div key={hud.guide ?? "tips"} className="max-h-[55%] shrink-0 overflow-y-auto pt-2"><MynxiTutor api={api} onGesture={gesture} small /></div> : null}
          {/* Side layout: the tips also head the build column (capped, scrolling), never the board column.
              A phone shows one at a time (tipDock): the next comes when it is dismissed. */}
          {side ? <div className="max-h-[40%] shrink-0 overflow-y-auto px-3 pt-2">{tipDock("side", "line")}</div> : null}
          <BuildFooter
            api={api}
            onGesture={gesture}
            column
            tools={zoomButton}
            backRoom={side && !hud.menu && (phase === "prep" || phase === "combat") ? <BackRoomTab api={api} onGesture={gesture} compact keyHint /> : null}
          />
        </aside>
      ) : null}
      <div data-board-controls className={`relative flex min-h-0 min-w-0 flex-1 flex-col ${phone ? "" : column ? "py-3 touch:py-1.5" : "sm:px-3"}`} style={phone === "landscape" ? { paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" } : undefined}>
        {phone === "portrait" ? <PhoneTop {...phoneHud} lesson={tutorOn && hud.guide != null} /> : showPlace && !phone ? <ComingUpBar api={api} /> : null}
        {showPlace && !column && !narrow && (!phone || (phone === "landscape" && tipOpen)) ? tipDock("top", phone ? "full" : "line") : null}
        {/* Mynxi's box goes above the board, not over it: the board (and any card) shrinks to fit below. */}
        {tutorOn && !side && (!phone || (showPlace && hud.workshop == null)) ? <MynxiTutor api={api} onGesture={gesture} small={narrow || phone != null} bar={tutorBar} /> : null}
        {/* Phones: the canvas lies behind the strips too; this box is the space between them, where the board is fitted. */}
        <div ref={clearRef} data-board-box className={`flex min-h-0 flex-1 flex-col ${phone ? "" : "relative"}`}>
        <canvas
          ref={canvasRef}
          className={phone ? "absolute inset-0 h-full w-full touch-none bg-ink" : "min-h-0 w-full flex-1 touch-none bg-ink sm:rounded-xl sm:border sm:border-line"}
          onPointerMove={(e) => {
            if (e.pointerType === "touch") return touchMove(e);
            const p = toWorld(e.clientX, e.clientY);
            api.pointer(p.x, p.y, "move");
            // Mouse over a fruit: show what it is and what's on it.
            if (e.pointerType !== "mouse") return;
            let near: { id: number; d: number } | null = null;
            for (const f of api.world.enemies) {
              if (f.hp <= 0) continue;
              const d = Math.hypot(f.x - p.x, f.y - p.y);
              if (d <= f.r + 8 && (!near || d < near.d)) near = { id: f.id, d };
            }
            const box = e.currentTarget.parentElement!.getBoundingClientRect();
            setFoe(near ? { id: near.id, x: e.clientX - box.left, y: e.clientY - box.top, w: box.width } : null);
          }}
          onPointerLeave={() => setFoe(null)}
          onPointerDown={(e) => {
            gesture();
            if (e.pointerType === "touch") return touchDown(e);
            const p = toWorld(e.clientX, e.clientY);
            api.pointer(p.x, p.y, "down");
            tone(240, 0.06, "square", 0.03);
          }}
          onPointerUp={(e) => {
            if (e.pointerType === "touch") touchUp(e, true);
          }}
          onPointerCancel={(e) => {
            if (e.pointerType === "touch") touchUp(e, false);
          }}
        />
        {foe && showPlace && !hud.menu && !phone ? <EnemyCard api={api} hover={foe} boxW={box.w - layout.left - layout.right} /> : null}
        {hud.paused && !hud.menu && !hud.checkout && showPlace && !phone ? (
          <div className="pointer-events-none absolute inset-3 grid place-items-center">
            <p className="rounded-xl border border-line bg-ink/80 px-4 py-2 font-display text-xl">Paused</p>
          </div>
        ) : null}
        {(phase === "prep" || phase === "combat") && !hud.menu && !wide && !phone && (!(narrow || side) || hud.workshop != null) ? <BackRoomTab api={api} onGesture={gesture} /> : null}
        {phase === "select" ? <SetupScreen api={api} onGesture={gesture} /> : null}
        {phase !== "combat" && phase !== "prep" && phase !== "select" && phase !== "coldopen" && phase !== "poster" && !phone ? (
          <CardOverlay hudPhase={phase} api={api} onGesture={gesture} />
        ) : null}
        </div>
        {phone === "portrait" && showPlace ? <PhoneBottom {...phoneHud} lesson={tutorOn && hud.guide != null} tips={tipDock("bottom", "line")} /> : null}
      </div>
      {phone === "landscape" ? <PhoneRightRail {...phoneHud} width={rails.right} /> : null}
      {wide ? (
        <aside aria-label="Back room column" className="b-rail relative flex min-h-0 shrink-0 flex-col px-3 py-3" style={{ width: layout.right }}>
          {tipDock("side", "full")}
          {!hud.menu ? <BackRoomTab api={api} onGesture={gesture} docked /> : null}
          {hud.workshop == null ? <ChosenTower api={api} /> : null}
        </aside>
      ) : null}
      </div>

      {showPlace && narrow ? tipDock("bottom", "line") : null}
      {showPlace && !column && !phone ? (
        <BuildFooter
          api={api}
          onGesture={gesture}
          tools={zoomButton}
          backRoom={narrow && !hud.menu && (phase === "prep" || phase === "combat") ? <BackRoomTab api={api} onGesture={gesture} compact /> : null}
        />
      ) : null}
      </div>
      {/* Phones: the back room and the between-wave cards open over the board and the build side; money and Menu stay in reach. */}
      {phone && (!showPlace || (hud.workshop != null && !hud.menu)) ? (
        <div
          data-phone-over
          className="absolute right-0 bottom-0 z-20 flex flex-col"
          style={phone === "landscape" ? { top: 0, left: `calc(${rails.left}px + env(safe-area-inset-left))`, paddingRight: "env(safe-area-inset-right)" } : { top: `calc(${PHONE_TOP_ROW} + env(safe-area-inset-top))`, left: 0 }}
        >
          {/* Over the back room too: above its title and Close, never on them. */}
          {tutorOn ? <MynxiTutor api={api} onGesture={gesture} small bar={tutorBar} /> : null}
          <div className="relative min-h-0 flex-1">
            {showPlace ? <BackRoomTab api={api} onGesture={gesture} /> : <CardOverlay hudPhase={phase} api={api} onGesture={gesture} />}
          </div>
        </div>
      ) : null}
      {phase === "coldopen" ? (
        <TitleScreen
          catalogue={<GrandCatalogue api={api} onGesture={gesture} />}
          catalogueNote={hud.catalogueNote}
          onCatalogue={() => api.dismissCatalogueNote()}
          gilded={hud.cosmetics.gilded}
          settings={<SettingsPanel api={api} muted={muted} music={music} onMute={toggleMute} onMusic={toggleMusic} onGesture={gesture} />}
          saved={hud.saved}
          summary={
            hud.guideDone
              ? `${setupSummary(hud)}${hud.saved || hud.hero ? "" : ". Pick your own with New night."}`
              : "Your first night is Mynxi's tutorial: a few short lessons, then the full setup opens."
          }
          note={hud.setupNote}
          notices={notices}
          resume={
            resumable
              ? {
                  label: resumable.night !== "endless" ? `Resume wave ${resumable.wave} of ${resumable.waveCount}` : `Resume wave ${resumable.wave}`,
                  detail: `${KEEPER_NAMES[resumable.hero].name}: ${resumable.seeds} seeds, ${resumable.lives}/${resumable.maxLives} stacks.`,
                  onResume: () => {
                    gesture();
                    tone(220, 0.08, "triangle", 0.04);
                    // The save as it is now, not as this tab first read it: another tab may have played on.
                    const aside = resumable.raw !== savedRun;
                    const now = aside ? asideRuns(runStore).find((x) => x === resumable.raw) : load(RUN_KEY);
                    if (now && api.resumeRun(now)) {
                      // This tab plays the night from here: another tab still on it stops saving.
                      takeSlot();
                      if (aside) {
                        save(RUN_KEY, now);
                        takeRunBack(runStore, now);
                      }
                      elsewhereRef.current = false;
                      setRunElsewhere(false);
                    } else {
                      // Nothing is thrown away: the Title looks again and says why.
                      setSavedRun(load(RUN_KEY));
                    }
                  },
                }
              : undefined
          }
          onStart={() => {
            gesture();
            tone(220, 0.08, "triangle", 0.04);
            api.continueRun();
          }}
          onKeeper={() => {
            gesture();
            tone(240, 0.06, "triangle", 0.04);
            api.openSetup();
          }}
          onInstall={installable ? () => void promptInstall() : undefined}
          onQuit={isDesktopApp() ? () => window.melongeddonDesktop?.quit() : undefined}
          onTutorial={
            hud.guideDone
              ? () => {
                  gesture();
                  tone(220, 0.08, "triangle", 0.04);
                  api.startTutorial();
                }
              : undefined
          }
          guide={
            hud.guideDone
              ? undefined
              : {
                  onSkip: () => {
                    gesture();
                    api.skipGuide();
                  },
                }
          }
        />
      ) : null}
      {phase === "poster" ? (
        (
          <RoomScreen
            map={hud.map}
            kicker={hud.night === "siege" ? "Night three" : KEEPER_NAMES[hud.hero ?? "mynxi"].role}
            title={hud.night === "siege" ? "The Siege" : BOARDS[hud.map].name}
            joke={hud.night === "siege" ? SIEGE_JOKE : (ROOM_JOKE[hud.map] ?? ROOM_JOKE.stacks!)}
            action={hud.night === "overflow" ? "Cover the chute" : hud.night === "siege" ? "Hold the courtyard" : "To the carpet"}
            onAction={() => {
              gesture();
              tone(260, 0.08, "triangle", 0.04);
              api.beginNight();
            }}
            onBack={() => {
              gesture();
              api.backToSetup();
            }}
            backLabel={hud.guide != null && !hud.guideDone ? "Back to title" : undefined}
            armours={
              hud.hero === "michael"
                ? {
                    isOpen: (armour) => api.armourOpen(armour),
                    onWear: (armour) => {
                      gesture();
                      tone(260, 0.08, "triangle", 0.04);
                      api.pickArmour(armour);
                    },
                  }
                : undefined
            }
          />
        )
      ) : null}
      {hud.checkout && runLive && !hud.menu ? <CheckoutPanel api={api} onGesture={gesture} /> : null}
      {catalogueAt ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <MenuCard title="Grand Catalogue" onBack={closeCatalogue} wide="library">
            <GrandCatalogue key={`${catalogueAt.room}:${catalogueAt.reward?.id ?? ""}`} api={api} onGesture={gesture} focus={catalogueAt.room} reward={catalogueAt.reward} inRun={runLive} />
          </MenuCard>
        </div>
      ) : null}
      {hud.menu && runLive ? (
        <PauseMenu api={api} muted={muted} music={music} onMute={toggleMute} onMusic={toggleMusic} onGesture={gesture} />
      ) : null}
      {runElsewhere && elsewhereNote && runLive ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div
            role="alertdialog"
            aria-labelledby="elsewhere-title"
            className="flex w-full max-w-xs flex-col gap-2 rounded-md border border-[#d7b56a]/70 bg-[#100c0e]/92 px-4 py-4 text-center shadow-[inset_0_0_0_1px_rgba(215,181,106,0.22)]"
          >
            <p id="elsewhere-title" className="font-display text-2xl font-semibold text-[#f6e7b4]">
              Carried on in another tab
            </p>
            <p className="text-sm leading-relaxed text-[#f4ead8]">
              This night was picked up in another tab (or a new night started there), so this tab no longer saves it. Carry on in the other tab.
            </p>
            <MenuButton
              gold
              onClick={() => {
                gesture();
                setElsewhereNote(false);
                api.toTitle();
              }}
            >
              Back to the title
            </MenuButton>
            <MenuButton
              onClick={() => {
                gesture();
                setElsewhereNote(false);
              }}
            >
              Play on here (not saved)
            </MenuButton>
          </div>
        </div>
      ) : null}
    </main>
  );
}
