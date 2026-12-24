import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Crown, Droplet, TriangleAlert } from "lucide-react";
import { BOARDS, deepWave, DOOR_LETTER, DOOR_NAME, EXIT_COLOR, EXIT_NAME, NATIVE_INFO, exitCostText, type WaveGroup } from "@/game/engine";
import { describeEnemy, fruitFromGroup } from "@/game/enemyInfo";
import { chipsFor, type Chip } from "@/game/chips";
import { COUNTERS, countersFor, unanswered, type BuildInfo } from "@/game/counters";
import { enemySpriteSrc } from "@/game/draw";
import { EnemyCardBody } from "@/components/EnemyCard";
import { MarkIcon, type MarkId } from "@/components/marks";
import { isFast, otherFlags, otherNotes, warningsFor, type Warning } from "@/game/warnings";
import { load, save } from "@/lib/storage";
import type { GameApi } from "@/components/ui";

/** Settings: the Coming up bar is on unless switched off. */
export const WAVEBAR_KEY = "melongeddon-wavebar";
export const WAVEBAR_EVENT = "melongeddon:wavebar";
const EVENT = WAVEBAR_EVENT;
/** The phoneland variant in styles.css. */
const PHONE_SIDEWAYS = "(pointer: coarse) and (orientation: landscape) and (max-height: 500px)";
export const waveBarOn = () => load(WAVEBAR_KEY) !== "off";
export function setWaveBar(on: boolean) {
  save(WAVEBAR_KEY, on ? "" : "off");
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

/** Stand-in colours (and a letter) while an enemy's painted sprite hasn't arrived yet. */
const STAND_IN: Record<string, { fill: string; letter: string }> = {
  melon: { fill: "#3f9a5c", letter: "M" },
  corn: { fill: "#e6c36a", letter: "C" },
  pumpkin: { fill: "#e8883a", letter: "P" },
  karl: { fill: "#c0502a", letter: "K" },
  goose: { fill: "#f4f1e8", letter: "G" },
  cat: { fill: "#d8954a", letter: "C" },
};

/** The chip's picture: the enemy's own sprite, or a drawn stand-in if it hasn't been painted yet. */
export function ChipPicture({ src, kind }: { src: string; kind: string }) {
  const [failed, setFailed] = useState(!src);
  if (failed) {
    const s = STAND_IN[kind] ?? { fill: "#c4aa96", letter: "?" };
    return (
      <span className="grid h-full w-full place-items-center rounded-full text-[0.6875rem] font-bold text-deep" style={{ backgroundColor: s.fill }}>
        {s.letter}
      </span>
    );
  }
  return <img src={src} alt="" className="h-full w-full object-contain" onError={() => setFailed(true)} />;
}

/** A group's modifier badges: the marks the board draws on fruit, as short labels. */
export function badges(g: WaveGroup | Chip): Array<{ id: MarkId; text: string; title: string; tone: string }> {
  const out: Array<{ id: MarkId; text: string; title: string; tone: string }> = [];
  if (g.boss && !g.mini) out.push({ id: "boss", text: "boss", title: "Boss: costs 3 stacks if it gets through", tone: "#e6c36a" });
  if (g.guard === "rind") out.push({ id: "shell", text: "shell", title: "Shell: soaks the first 3 hits, then cracks", tone: "#f3e2c4" });
  if (g.guard === "husk") out.push({ id: "husk", text: "husk", title: "Husk: freeze, slows and the Bell don't work", tone: "#e6c36a" });
  if (g.guard === "damp") out.push({ id: "damp", text: "damp", title: "Damp: fire barely works", tone: "#8fbcd8" });
  if (g.split) out.push({ id: "split", text: "split", title: "Split: cracks into four melons", tone: "#f3e2c4" });
  if (g.raw) out.push({ id: "raw", text: "raw", title: "Raw: the first burn bakes it into bread", tone: "#e8b56a" });
  if (g.pit) out.push({ id: "pit", text: "pit", title: "Stone: splash, fire and puddles barely touch it", tone: "#b0a896" });
  if (g.gall) out.push({ id: "gall", text: "gall", title: "A gall rides behind it and heals it", tone: "#6fbf4a" });
  if (g.borrower) out.push({ id: "seeds", text: "seeds", title: "A borrower takes seeds at the door", tone: "#e6c36a" });
  if (g.chute) out.push({ id: "chute", text: "↩ chute", title: "Up the chute: comes in at the door and walks back", tone: "#8fbcd8" });
  if (g.siege === "para") out.push({ id: "para", text: "drop", title: "Paratrooper: lands on a drop point halfway", tone: "#d8c9a8" });
  if (g.siege === "boxed") out.push({ id: "boxed", text: "box", title: "Box Cat: aimed shots can't target it", tone: "#d8b98a" });
  if ("mixed" in g && g.mixed) out.push({ id: "mixed", text: "mixed", title: "Mixed in among the others, not in one bunch", tone: "#c4aa96" });
  if (isFast(g)) out.push({ id: "fast", text: "fast", title: "Fast on its feet", tone: "#f3b0a0" });
  if (g.siege === "tank") out.push({ id: "tank", text: "tank", title: "Front armour: half damage from towers ahead of it", tone: "#d8b98a" });
  if (g.native) out.push({ id: "room", text: "room", title: `${NATIVE_INFO[g.native].name}: this room's own fruit`, tone: "#8fdc6a" });
  if (g.mini) out.push({ id: "boss", text: "mini", title: "Mini-boss: much less health than the finale's", tone: "#e6c36a" });
  return out;
}

/** One warning: its mark, what and how many, and what beats it (left out when the "don't answer" line says it). */
export function WarningText({ w, said = false }: { w: Warning; said?: boolean }) {
  const tail = said ? "" : w.counter || w.does;
  return (
    <>
      <MarkIcon id={w.id} />
      <span>
        <span className="font-semibold text-[#f2a0a8]">
          {w.words} ×{w.count}
        </span>
        {tail ? <span className="text-parchment">: {tail}</span> : null}
      </span>
    </>
  );
}

/** "Your towers don't answer…": between waves only, not in the tutorial's first two waves. */
export function unansweredIn(api: GameApi, preview: ReturnType<GameApi["comingUp"]>) {
  const hud = api.world.hud;
  const kinds = new Set(api.world.towers.map((t) => (t.kind === "copycat" && t.copy ? t.copy.kind : t.kind)));
  const build: BuildInfo = { kinds, upgrades: hud.upgrades, dropsCovered: preview.drops.every((d) => api.dropCovered(d)) };
  const needs = [...new Set(preview.groups.flatMap((g) => countersFor({ ...g, boss: g.boss, para: g.siege === "para" })))];
  const quiet = hud.tutorial && preview.index < 2;
  return hud.phase !== "combat" && !quiet && api.world.towers.length > 0 ? unanswered(needs, build) : [];
}

/**
 * The Coming up bar: a slim strip over the board. Between waves, the next wave; during one, what's still to
 * come. One chip per kind of identical enemy, in order of first arrival ("mixed" when they're spread through
 * the wave; tap or hover for the enemy card), threat pips against tonight's other waves, up to three
 * warnings, and a gentle line when nothing you've built answers something in it. Never pauses the game or
 * takes focus from the board.
 */
export function ComingUpBar({ api }: { api: GameApi }) {
  const hud = api.world.hud;
  const [on, setOn] = useState(waveBarOn);
  const [, setTick] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sync = () => setOn(waveBarOn());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  // During a wave the list counts down: look again a few times a second.
  useEffect(() => {
    if (hud.phase !== "combat") return;
    const t = window.setInterval(() => setTick((n) => n + 1), 400);
    return () => window.clearInterval(t);
  }, [hud.phase]);
  // A phone on its side: the chips wrap onto rows with one in view, so none is ever cut by the threat pips;
  // "+N" turns to the next row. Elsewhere `rest` stays 0 and nothing changes.
  const list = useRef<HTMLUListElement>(null);
  const [rest, setRest] = useState(0);
  const measure = () => {
    const ul = list.current;
    if (!ul || !window.matchMedia(PHONE_SIDEWAYS).matches) return setRest(0);
    const kids = [...ul.children] as HTMLElement[];
    const wide = kids.reduce((n, k) => n + k.offsetWidth, 0) + 4 * Math.max(0, kids.length - 1);
    // The button takes room itself: judge by the room there is without it.
    const room = ul.clientWidth + (more.current ? more.current.offsetWidth + 8 : 0);
    const row = kids.filter((k) => Math.abs(k.offsetTop - ul.scrollTop) < k.offsetHeight / 2).length;
    setRest(wide <= room ? 0 : kids.length - row);
  };
  const more = useRef<HTMLButtonElement>(null);
  useLayoutEffect(measure);
  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  const turn = () => {
    const ul = list.current;
    if (!ul) return;
    const last = ul.scrollTop + ul.clientHeight >= ul.scrollHeight - 2;
    ul.scrollTop = last ? 0 : ul.scrollTop + ul.clientHeight + 4;
    setOpen(null);
    measure();
  };
  // Esc or a click elsewhere closes an open card.
  useEffect(() => {
    if (open == null) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      e.preventDefault();
      setOpen(null);
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);
  if (!on) return null;
  const preview = api.comingUp();
  const between = hud.phase !== "combat";
  const chips = chipsFor(preview.groups);
  if (!preview.groups.length && !between) return null;

  const missing = unansweredIn(api, preview);
  const warnings = warningsFor(preview.groups);
  const flags = otherFlags(preview.flags);
  const notes = otherNotes(preview.notes);

  return (
    <div ref={box} data-board-controls data-brass className="relative z-20 shrink-0 border-b border-line/60 bg-ink/85 px-2 py-1 text-[0.8125rem]">
      <div className="flex items-center gap-2">
        <p className="shrink-0 text-[0.6875rem] leading-tight tracking-[0.14em] text-gold uppercase">
          {between ? `Next · wave ${preview.index + 1}` : "Still to come"}
          <span className="hidden normal-case tracking-normal text-muted sm:inline phoneland:hidden"> · {preview.name}</span>
        </p>
        {BOARDS[hud.map].heights && (deepWave(preview.index + 1, hud.waveCount || null, hud.difficulty) || (between && hud.plugged)) ? (
          <span
            data-flood
            className="flex shrink-0 items-center gap-0.5 rounded-md border border-[#4f9cc4]/70 bg-[#13232c] px-1 py-0.5 text-[#9fd3ec]"
            title={[deepWave(preview.index + 1, hud.waveCount || null, hud.difficulty) ? "Floods the middle floor" : "", between && hud.plugged ? "The drain's plugged: this wave starts flooded" : ""].filter(Boolean).join(" · ")}
          >
            <Droplet size={13} aria-hidden />
            <span className="hidden sm:inline">{deepWave(preview.index + 1, hud.waveCount || null, hud.difficulty) ? "Floods the middle floor" : "Starts flooded"}</span>
          </span>
        ) : null}
        <ul ref={list} onScroll={measure} className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-0.5 phoneland:relative phoneland:h-10 phoneland:snap-y phoneland:snap-mandatory phoneland:flex-wrap phoneland:content-start phoneland:gap-y-2 phoneland:overflow-x-hidden phoneland:overflow-y-auto phoneland:[scrollbar-width:none] phoneland:[&::-webkit-scrollbar]:hidden" aria-label="Enemies coming">
          {chips.map((g, i) => {
            const marks = badges(g);
            const src = enemySpriteSrc(g);
            return (
              <li key={i} className="relative shrink-0 phoneland:snap-center">
                <button
                  type="button"
                  aria-expanded={open === i}
                  title={`${describeEnemy(fruitFromGroup(g), api.world).name} ×${g.count}${g.door ? ` · ${DOOR_NAME[g.door]}` : ""}${g.exit ? ` · out by the ${EXIT_NAME[g.exit]}` : ""}${marks.length ? ` · ${marks.map((m) => m.text).join(", ")}` : ""}`}
                  aria-label={`${describeEnemy(fruitFromGroup(g), api.world).name} ×${g.count}${g.door ? ` · ${DOOR_NAME[g.door]}` : ""}${g.exit ? ` · out by the ${EXIT_NAME[g.exit]}` : ""}${marks.length ? ` · ${marks.map((m) => m.text).join(", ")}` : ""}`}
                  className={`touch-hit flex items-center gap-1 rounded-md border px-1 py-0.5 touch:min-h-9 ${g.boss ? "border-gold bg-chosen" : open === i ? "border-brass bg-chosen" : "border-line/70 bg-panel/70"} hover:border-brass`}
                  onClick={() => setOpen(open === i ? null : i)}
                  onPointerEnter={(e) => {
                    if (e.pointerType === "mouse") setOpen(i);
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === "mouse") setOpen(null);
                  }}
                >
                  <span className={`relative grid shrink-0 place-items-center ${g.boss ? "size-7" : "size-6"}`}>
                    <ChipPicture key={src} src={src} kind={g.kind} />
                    {g.boss ? <Crown className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 text-gold" aria-hidden="true" /> : null}
                  </span>
                  <span className="font-semibold text-parchment">×{g.count}</span>
                  {/* A board with doors: which door this group comes in by. */}
                  {g.door ? (
                    <span className="rounded-sm border border-gold/60 px-0.5 text-[0.625rem] leading-tight font-semibold text-gold" aria-label={DOOR_NAME[g.door]}>
                      {DOOR_LETTER[g.door]}
                    </span>
                  ) : null}
                  {/* A board with exits: a small door in the colour of the exit this group leaves by. */}
                  {g.exit ? (
                    <span
                      className="inline-block h-3 w-2 rounded-t-sm border"
                      style={{ backgroundColor: EXIT_COLOR[g.exit], borderColor: `${EXIT_COLOR[g.exit]}` }}
                      aria-label={`Out by the ${EXIT_NAME[g.exit]}`}
                    />
                  ) : null}
                  {marks.length ? (
                    <span className="flex gap-0.5">
                      {marks.map((m) => (
                        <span key={m.text} title={m.title} className="hidden items-center gap-0.5 rounded px-0.5 text-[0.8125rem] leading-tight sm:inline-flex phoneland:hidden" style={{ color: m.tone, border: `1px solid ${m.tone}55` }}>
                          <MarkIcon id={m.id} className="size-3" />
                          {m.text}
                        </span>
                      ))}
                      {/* Narrow screens: one picture per mark (never colour alone); the card has the detail. */}
                      {marks.map((m) => (
                        <span key={`${m.text}-mark`} className="sm:hidden phoneland:block" style={{ color: m.tone }}>
                          <MarkIcon id={m.id} />
                        </span>
                      ))}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
          {!preview.groups.length ? <li className="text-muted">Nothing left to come.</li> : null}
        </ul>
        {rest > 0 ? (
          <button ref={more} type="button" data-more-chips aria-label={`${rest} more kinds coming: show the next`} className="touch-hit hidden h-9 w-11 shrink-0 place-items-center rounded-md border border-line/70 text-parchment phoneland:grid" onClick={turn}>
            +{rest}
          </button>
        ) : null}
        {/* Threat: pips against tonight's other waves, and against the wave before. */}
        <div className="flex shrink-0 items-center gap-1" title={`Threat ${preview.pips} of 5 against tonight's waves${preview.trend === "up" ? ", tougher than the last" : preview.trend === "down" ? ", a breather after the last" : ""}`}>
          <span className="flex gap-0.5" aria-label={`Threat ${preview.pips} of 5`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n} className={`h-2.5 w-1.5 rounded-sm ${n <= preview.pips ? (preview.pips >= 4 ? "bg-flesh" : "bg-gold") : "bg-panel-2"}`} />
            ))}
          </span>
          {preview.trend === "up" ? <ArrowUp className="size-3 text-flesh" aria-label="Tougher" /> : preview.trend === "down" ? <ArrowDown className="size-3 text-[#8fdc6a]" aria-label="A breather" /> : null}
        </div>
      </div>
      {warnings.length || flags.length || notes.length || missing.length ? (
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {warnings.length ? (
            <ul data-warnings className="contents" aria-label="Watch for">
              {warnings.slice(0, 3).map((w) => (
                <li key={w.id} className="flex items-center gap-1 rounded bg-flesh/15 px-1 text-[0.8125rem] text-[#f2a0a8]">
                  <WarningText w={w} said={missing.some((id) => id === w.id)} />
                </li>
              ))}
            </ul>
          ) : null}
          {flags.map((f) => (
            <span key={f} className="rounded bg-flesh/15 px-1 text-[0.8125rem] font-semibold text-[#f2a0a8]">
              {f}
            </span>
          ))}
          {notes.slice(0, 2).map((n) => (
            <span key={n} className="hidden text-[0.8125rem] text-muted sm:inline">
              {n}
            </span>
          ))}
          {missing.length ? (
            <span className="flex items-center gap-1 text-[0.8125rem] text-[#f2c86a]" role="status">
              <TriangleAlert className="size-3 shrink-0" aria-hidden="true" />
              Your towers don't answer {missing.map((id) => COUNTERS[id].label).join(", ")}: bring {missing.map((id) => COUNTERS[id].beats).join("; ")}.
            </span>
          ) : null}
        </div>
      ) : null}
      {open != null && chips[open] ? (
        <div role="tooltip" className="absolute top-full left-2 z-30 mt-1 w-[17rem] max-w-[calc(100%-1rem)] rounded-lg border border-brass/70 bg-ink/95 px-3 py-2 text-left shadow-xl">
          <EnemyCardBody info={describeEnemy(fruitFromGroup(chips[open]), api.world)} preview />
          <p className="mt-1.5 text-[0.8125rem] text-muted">
            ×{chips[open].count} {between ? "next wave" : "still to come"}
            {BOARDS[hud.map].hp && BOARDS[hud.map].hp !== 1 ? " · this room's health included" : ""}
          </p>
          {(() => {
            const exitId = chips[open].exit;
            const exit = exitId ? BOARDS[hud.map].exits?.find((x) => x.id === exitId) : undefined;
            return exit ? (
              <p className="mt-1 flex items-center gap-1.5 text-[0.8125rem] text-parchment">
                <span className="inline-block h-3 w-2 rounded-t-sm" style={{ backgroundColor: EXIT_COLOR[exit.id] }} aria-hidden="true" />
                {EXIT_NAME[exit.id]}: {exitCostText(exit)}
              </p>
            ) : null;
          })()}
        </div>
      ) : null}
    </div>
  );
}
