import { useOnScreen } from "@/lib/onScreen";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { holdArtFor } from "@/lib/artHold";
import { asset } from "@/lib/asset";
import { BOARDS, KEEPER_TOWERS, MAP_GOALS, PICKABLE_MAPS, TOWERS, TOWER_GROUPS, TOWER_TYPE, TYPE_INFO, MIDNIGHT_WAVES, WAVE_COUNT } from "@/game/engine";
import { HOTKEY_HELP } from "@/components/hotkeys";
import { KEEPERS } from "@/components/keeperCards";
import { MenuButton, MenuCard } from "@/components/ui";

/** Something the player should know about their saves, over the menu's buttons. */
export interface TitleNotice {
  id: string;
  title: string;
  body: string;
  action?: { label: string; onClick: () => void };
}

export function TitleScreen({
  settings,
  catalogue,
  catalogueNote,
  onCatalogue,
  gilded,
  onStart,
  onKeeper,
  saved,
  summary,
  note,
  onInstall,
  onQuit,
  guide,
  onTutorial,
  resume,
  notices = [],
}: {
  notices?: TitleNotice[];
  /** Phones: a night that was in play when the page went away (a reload, or the phone dropping the tab). */
  resume?: { label: string; detail: string; onResume: () => void };
  settings: ReactNode;
  /** The Grand Catalogue (rooms and shelves), shown from the menu. */
  catalogue: ReactNode;
  /** One-time note after the move to the Grand Catalogue (cleared when it's opened). */
  catalogueNote?: string;
  onCatalogue?: () => void;
  /** The Restricted Section's gilded title screen (a cosmetic). */
  gilded?: boolean;
  /** Play Mynxi's tutorial again (shown once it has been done or skipped). */
  onTutorial?: () => void;
  /** The guided first night is still to do: New night stays locked, and it can be skipped. */
  guide?: { onSkip: () => void };
  /** Shown when the browser can install the game as an app. */
  onInstall?: () => void;
  /** Desktop app only: close the window. */
  onQuit?: () => void;
  saved: boolean;
  summary: string;
  note: string;
  onStart: () => void;
  onKeeper: () => void;
}) {
  const [view, setView] = useState<"menu" | "howto" | "settings" | "catalogue">("menu");
  const startRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  /** The menu button under the pointer (or keyboard focus), and the line that says what it does. */
  const [hint, setHint] = useState<{ text: string; rect: DOMRect } | null>(null);
  /** Set while the menu takes focus by itself: that doesn't pop a hint over the painting. */
  const quiet = useRef(false);
  const hintFor = (text: string) => (el: HTMLElement | null) => {
    if (quiet.current) return;
    if (!el) return setHint(null);
    // Level with its button, but outside the whole menu: it never covers the entry beside it.
    const at = el.getBoundingClientRect();
    const menu = menuRef.current?.getBoundingClientRect() ?? at;
    setHint({ text, rect: new DOMRect(menu.x, at.y, menu.width, at.height) });
  };
  useEffect(() => {
    if (view !== "menu") setHint(null);
  }, [view]);
  // Focus the main button whenever the menu shows, so Enter starts and arrows have a place to begin.
  useEffect(() => {
    if (view !== "menu") return;
    quiet.current = true;
    startRef.current?.focus({ preventScroll: true });
    quiet.current = false;
  }, [view]);
  // Esc on a sub-card returns to the menu.
  useEffect(() => {
    if (view === "menu") return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setView("menu");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view]);
  // The arrows move between the menu buttons in order, wrapping at the ends.
  const onMenuKey = (e: ReactKeyboardEvent) => {
    if (!["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"].includes(e.key)) return;
    const items = [...(menuRef.current?.querySelectorAll("button") ?? [])];
    if (!items.length) return;
    e.preventDefault();
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
    items[(at < 0 ? 0 : at + step + items.length) % items.length].focus();
  };
  // The smaller entries stand two to a row; with an odd number the first has a row to itself.
  const odd = (3 + (onTutorial ? 1 : 0) + (onInstall ? 1 : 0) + (onQuit ? 1 : 0)) % 2 === 1;
  const line = "px-1 text-center text-xs leading-snug text-parchment";
  return (
    <div className="b-title absolute inset-0 z-20 overflow-hidden">
      {/* Phones hang it twice: one copy fills the screen, the other shows the whole name (brass.css). */}
      <Painting className="b-title-back" />
      <Painting />
      {/* The gilded title (a Restricted Section cosmetic): gold trim around the whole screen. */}
      {gilded ? (
        <div
          className="pointer-events-none absolute inset-2 rounded-md border-2 border-[#e6c36a]/80 shadow-[inset_0_0_0_4px_rgba(20,12,16,0.6),inset_0_0_0_5px_rgba(230,195,106,0.55),0_0_24px_rgba(230,195,106,0.35)]"
          aria-hidden="true"
        />
      ) : null}
      <div className="b-title-menu">
        {view === "menu" ? (
          <div ref={menuRef} data-brass className="b-case flex max-h-full flex-col gap-2 overflow-x-hidden overflow-y-auto p-3 tiny:gap-1.5 tiny:p-2" role="group" aria-label="Main menu" onKeyDown={onMenuKey}>
            {notices.map((n) => (
              <section key={n.id} data-save-notice={n.id} role="status" aria-labelledby={`notice-${n.id}`} className="b-inset flex-none rounded-md border border-gold/60 px-3 py-2 text-center">
                <h2 id={`notice-${n.id}`} className="font-display text-lg leading-tight font-semibold text-gold">
                  {n.title}
                </h2>
                <p className="mt-1 text-xs leading-snug text-parchment">{n.body}</p>
                {n.action ? (
                  <button type="button" className="mt-1 rounded px-2 py-1 text-xs text-parchment underline underline-offset-2 touch:min-h-11" onClick={n.action.onClick}>
                    {n.action.label}
                  </button>
                ) : null}
              </section>
            ))}
            {resume ? (
              <>
                <MenuButton gold ref={startRef} onClick={resume.onResume} onHint={hintFor("Pick the night up where you left it.")}>
                  {resume.label}
                </MenuButton>
                <p className={line}>{resume.detail}</p>
              </>
            ) : null}
            <MenuButton
              gold={!resume}
              ref={resume ? undefined : startRef}
              onClick={onStart}
              onHint={hintFor(
                guide
                  ? "Start your first night: Mynxi walks you through it in a few short lessons."
                  : saved
                    ? "Jump straight back in with the same night, room, keeper and difficulty as last time (shown just below)."
                    : "Play right away with the setup shown just below.",
              )}
            >
              {resume ? "Start it fresh" : saved ? "Continue" : "Start"}
            </MenuButton>
            <p className={line}>
              {summary}
              {note ? <span className="mt-0.5 block text-gold">{note}</span> : null}
            </p>
            {guide ? (
              <>
                <MenuButton disabled onClick={() => {}} onHint={hintFor("Opens after the guided first night. Then you pick your own keeper, room and difficulty.")}>
                  New night (after your first night)
                </MenuButton>
                <button
                  type="button"
                  className="rounded px-2 py-1 text-xs text-parchment underline underline-offset-2 touch:min-h-11"
                  onClick={guide.onSkip}
                  onPointerEnter={(e) => e.pointerType === "mouse" && hintFor(SKIP_HINT)(e.currentTarget)}
                  onPointerLeave={() => setHint(null)}
                  onFocus={(e) => e.currentTarget.matches(":focus-visible") && hintFor(SKIP_HINT)(e.currentTarget)}
                  onBlur={() => setHint(null)}
                >
                  Played before? Skip the guide
                </button>
              </>
            ) : (
              <MenuButton onClick={onKeeper} onHint={hintFor("Set up a night yourself: choose your keeper, then the room, difficulty and night to play.")}>
                New night
              </MenuButton>
            )}
            {catalogueNote ? (
              <p className="px-1 text-center text-xs leading-snug text-gold" role="status">
                {catalogueNote}
              </p>
            ) : null}
            <div className="grid grid-cols-2 gap-2 tiny:gap-1.5">
              <MenuButton
                small={odd ? "wide" : true}
                onClick={() => {
                  onCatalogue?.();
                  setView("catalogue");
                }}
                onHint={hintFor(
                  "The library is in pieces. Spend the Catalogue Fragments you earn from nights and achievements to restore its rooms, and each room opens something for good: a new map, keeper, bookmark, keeper tower or look.",
                )}
              >
                Grand Catalogue
              </MenuButton>
              {onTutorial ? (
                <MenuButton small onClick={onTutorial} onHint={hintFor("Play Mynxi's guided first night again, with her lessons.")}>
                  Tutorial
                </MenuButton>
              ) : null}
              <MenuButton small onClick={() => setView("howto")} onHint={hintFor("A quick reference: controls, the tower tabs, keepers, nights and rooms.")}>
                How to play
              </MenuButton>
              <MenuButton small onClick={() => setView("settings")} onHint={hintFor("Sound, music, game speed, reduced motion and showing the tips again.")}>
                Settings
              </MenuButton>
              {onInstall ? (
                <MenuButton small onClick={onInstall} onHint={hintFor("Install Melongeddon so it opens in its own window and plays offline.")}>
                  Install app
                </MenuButton>
              ) : null}
              {onQuit ? (
                <MenuButton small onClick={onQuit} onHint={hintFor("Close the game. Your progress is saved.")}>
                  Quit
                </MenuButton>
              ) : null}
            </div>
          </div>
        ) : null}
        {view === "menu" && hint ? <MenuHint text={hint.text} rect={hint.rect} /> : null}
      </div>
      {view !== "menu" ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 p-4">
          {view === "howto" ? (
            <MenuCard title="How to play" onBack={() => setView("menu")} wide>
              <HowToPlay />
            </MenuCard>
          ) : null}
          {view === "catalogue" ? (
            <MenuCard title="Grand Catalogue" onBack={() => setView("menu")} wide="library">
              {catalogue}
            </MenuCard>
          ) : null}
          {view === "settings" ? (
            <MenuCard title="Settings" onBack={() => setView("menu")}>
              {settings}
            </MenuCard>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** The title painting. Its doorway was left dark for the menu; where the menu stands elsewhere, more library shows through it. */
function Painting({ className = "" }: { className?: string }) {
  const src = asset("sprites/screen-title.webp");
  const img = useRef<HTMLImageElement>(null);
  // Before the board behind the title is first drawn, which is what asks for its pictures.
  useLayoutEffect(() => (img.current ? holdArtFor(img.current) : undefined), []);
  return (
    <div className={`b-title-art ${className}`} aria-hidden="true">
      <img ref={img} src={src} alt="" className="block w-full max-w-none" />
      <div className="b-title-door" style={{ backgroundImage: `url("${src}")` }} />
    </div>
  );
}

/**
 * The full how-to-play page (public/how-to-play.html). On the web it sits next to the game; the desktop
 * app loads from file://, so it opens the published copy in the normal browser instead.
 */
const GUIDE_URL =
  typeof location !== "undefined" && location.protocol === "file:"
    ? "https://jorthalion.github.io/melongeddon_v1/how-to-play.html"
    : "how-to-play.html";

const SKIP_HINT = "Skip Mynxi's guided first night and go straight to setting up your own: keeper, room and difficulty. You can replay it later from Tutorial.";

/**
 * Title › How to play: the basics open, then the long reference lists (cannons, keepers, nights,
 * rooms) folded shut, so a newcomer meets a short page and opens only what they want.
 */
export function HowToPlay() {
  const h = "mt-4 mb-1 text-[0.625rem] tracking-[0.22em] text-gold uppercase first:mt-0";
  const fold = "mt-2 rounded-md border border-line/60 bg-ink/30 px-3 py-1.5 [&[open]]:pb-3";
  const sum = "cursor-pointer py-1 text-[0.6875rem] tracking-[0.22em] text-gold uppercase";
  return (
    <div className="text-left">
      <a
        href={GUIDE_URL}
        target="_blank"
        rel="noopener"
        className="b-inset mb-3 block rounded-md border border-gold/60 bg-ink/40 px-3 py-2 text-center font-semibold text-gold hover:bg-ink/60"
      >
        Read the full guide, with an index of every section ↗
      </a>
      <p className={h}>The basics</p>
      <p>
        Produce walks the carpet. Build cannons on the floor beside it; anything that reaches the far end costs a stack.
        Kills pay seeds. Midnight is {MIDNIGHT_WAVES} waves. The Overflow and the Siege are {WAVE_COUNT}. There is an upgrade pick now and then.
      </p>
      <p className="mt-1">
        Tap a cannon to see its stats or sell it. The Back room (B) upgrades every cannon of a kind (between waves). Esc or the ☰ button pauses.
      </p>
      <p className="mt-1">
        Some fruit wear armour: a shell or a rind soaks a few hits before it cracks. Hover a fruit on the carpet to see what it
        wears and what beats it.
      </p>
      <p className="mt-1">
        Your keeper gains XP every night. Each keeper level opens a perk, and some open new towers (the Trick tab says which level).
      </p>

      <p className={h}>More, when you want it</p>

      <details className={fold}>
        <summary className={sum}>Tower types</summary>
      <p className="text-muted">The tabs say what a tower is for. Its type says how it does damage, and which shared upgrades change it. Every upgrade card says what it affects.</p>
      <ul className="mt-1 space-y-1">
        {(Object.keys(TYPE_INFO) as Array<keyof typeof TYPE_INFO>).map((t) => (
          <li key={t}>
            <span className="font-semibold text-parchment">{TYPE_INFO[t].name}:</span> <span className="text-muted">{TYPE_INFO[t].blurb}</span>
          </li>
        ))}
      </ul>
      </details>

      <details className={fold}>
        <summary className={sum}>Cannons</summary>
      <ul className="space-y-1">
        {TOWER_GROUPS.map((g) => (
          <li key={g.id}>
            <span className="font-semibold text-parchment">
              {g.name} ({g.key.toUpperCase()}):
            </span>{" "}
            <span className="text-muted">
              {g.kinds.map((k) => `${TOWERS[k].name} (${TYPE_INFO[TOWER_TYPE[k]].name.toLowerCase()}, ${TOWERS[k].role.toLowerCase()})`).join(", ")}
            </span>
          </li>
        ))}
      </ul>
      </details>

      <details className={fold}>
        <summary className={sum}>Keeper towers (R)</summary>
      <p className="text-muted">Each keeper has towers only they can build, one of each at a time.</p>
      <ul className="mt-1 space-y-1">
        {KEEPERS.flatMap((k) =>
          KEEPER_TOWERS[k.id].map((kind) => (
            <li key={kind}>
              <span className="font-semibold text-parchment">
                {TOWERS[kind].name} ({k.name}):
              </span>{" "}
              <span className="text-muted">{TOWERS[kind].blurb}</span>
            </li>
          )),
        )}
      </ul>
      </details>

      <details className={fold}>
        <summary className={sum}>Keepers</summary>
      <ul className="space-y-1">
        {KEEPERS.map((k) => (
          <li key={k.id}>
            <span className="font-semibold text-parchment">{k.name}:</span>{" "}
            <span className="text-muted">{k.line}</span>
          </li>
        ))}
      </ul>
      </details>

      <details className={fold}>
        <summary className={sum}>Nights</summary>
      <ul className="space-y-1 text-muted">
        <li>
          <span className="font-semibold text-parchment">Midnight:</span> the first night. Twenty-one waves, and a
          finale in the last one.
        </li>
        <li>
          <span className="font-semibold text-parchment">The Overflow:</span> night two, under the returns chute. Fruit come up it and
          walk the carpet backwards. Take up to three late slips for a harder night and more keeper XP. Its Absurdity meter
          fills as you pop fruit; in the last two waves, every 25 of it sends one more shelled melon up the chute.
        </li>
        <li>
          <span className="font-semibold text-parchment">The Siege:</span> night three, in the courtyard, once you've won the
          Overflow. No fruit: geese, then cats, then both. Geese and cats hate each other, so let them meet.
        </li>
        <li>
          <span className="font-semibold text-parchment">Endless:</span> no last wave. Survive as long as you can.
        </li>
      </ul>
      </details>

      <details className={fold}>
        <summary className={sum}>Rooms</summary>
      <ul className="space-y-1">
        {PICKABLE_MAPS.map((id) => (
          <li key={id}>
            <span className="font-semibold text-parchment">{BOARDS[id].name}:</span>{" "}
            <span className="text-muted">
              {BOARDS[id].blurb}
              {MAP_GOALS[id] ? ` Unlock: ${MAP_GOALS[id]!.goal}` : ""}
            </span>
          </li>
        ))}
      </ul>
      </details>

      <details className={fold}>
        <summary className={sum}>Keys</summary>
      <p className="text-muted">{HOTKEY_HELP}</p>
      </details>
    </div>
  );
}

/**
 * What a title-menu button does: a card beside the menu (to its right, else its left), or above the button
 * when the screen is too narrow for either side.
 */
function MenuHint({ text, rect }: { text: string; rect: DOMRect }) {
  const box = useOnScreen<HTMLDivElement>();
  const width = 256;
  const gap = 14;
  const right = window.innerWidth - rect.right >= width + gap + 8;
  const left = rect.left >= width + gap + 8;
  const top = Math.max(8, Math.min(rect.top + rect.height / 2 - 28, window.innerHeight - 140));
  const style: React.CSSProperties = right
    ? { left: rect.right + gap, top, width }
    : left
      ? { right: window.innerWidth - rect.left + gap, top, width }
      : { left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.min(width, rect.width) - 8)), bottom: window.innerHeight - rect.top + 8, width: Math.min(width, rect.width) };
  return createPortal(
    <div
      ref={box}
      role="tooltip"
      data-menu-hint
      style={style}
      className="pointer-events-none fixed z-50 rounded-md border border-[#a07a3e] bg-[#1d1311] px-3 py-2 text-sm leading-snug text-[#f7ead0] shadow-[0_6px_18px_rgba(0,0,0,0.55)]"
    >
      {text}
    </div>,
    document.body,
  );
}
