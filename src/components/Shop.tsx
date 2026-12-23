import { useOnScreen } from "@/lib/onScreen";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Lock, Wrench, X } from "lucide-react";
import { CELL, TOWERS, TRICK_LEVEL, fittingDetail, fittingName, fittingsFor, groupOf, groupsFor, type ModId, type TowerKind } from "@/game/engine";
import { tone } from "@/game/audio";
import { BRASS, Price, TowerArt, brassLook } from "@/components/brass";
import { FittingArt } from "@/components/fittingArt";
import type { ScreenProps } from "@/components/ui";

/** The upgrade under the pointer (or focused), and where its card sits on screen. */
type Hovered = { id: ModId; rect: DOMRect };

/**
 * The hovered upgrade's card, beside the back room (above it on a narrow screen): what it does, with its
 * numbers, and how the kind's own stats change (before → after). The board draws the reach now and with it.
 */
function FittingCard({ api, kind, hovered, got, price }: { api: ScreenProps["api"]; kind: TowerKind; hovered: Hovered; got: boolean; price: number }) {
  const { id, rect } = hovered;
  const before = api.previewStats(kind);
  const after = got ? before : api.previewStats(kind, undefined, [id]);
  const change = (label: string, a: number, b: number, fmt: (n: number) => string) =>
    Math.abs(a - b) < 1e-6 ? null : { label, text: `${fmt(a)} → ${fmt(b)}` };
  const changes = [
    change("Damage", before.dmg, after.dmg, (n) => `${Math.round(n)}`),
    change("Reach", before.range, after.range, (n) => `${(n / CELL).toFixed(1)} tiles`),
    change("Between shots", before.interval, after.interval, (n) => `${n.toFixed(2)}s`),
    change("Goes through", before.pierce ?? 0, after.pierce ?? 0, (n) => `${n} fruit`),
  ].filter((c): c is { label: string; text: string } => c != null);
  const box = useOnScreen<HTMLDivElement>();
  const WIDTH = 288;
  const side = rect.left >= WIDTH + 16;
  const style: React.CSSProperties = side
    ? { right: window.innerWidth - rect.left + 8, top: Math.max(8, Math.min(rect.top, window.innerHeight - 220)), width: WIDTH }
    : { left: Math.max(8, Math.min(rect.left, window.innerWidth - WIDTH - 8)), bottom: window.innerHeight - rect.top + 8, width: WIDTH };
  return createPortal(
    <div
      ref={box}
      role="tooltip"
      data-fitting-card
      {...brassLook(api.world)}
      style={style}
      className="pointer-events-none fixed z-50"
    >
      <div data-brass className="b-panel px-3.5 py-3 text-sm shadow-2xl">
        <div className="flex items-baseline gap-2">
          <p className="min-w-0 flex-1 font-display text-base leading-tight font-semibold text-gold">{fittingName(kind, id)}</p>
          {got ? <span className="b-good shrink-0 text-[0.8125rem] font-semibold">Owned</span> : <Price price={price || "Free"} lit={api.world.hud.seeds >= price} className="shrink-0" />}
        </div>
        <p className="mt-1.5 leading-snug text-parchment">{fittingDetail(kind, id)}</p>
        {changes.length ? (
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 border-t border-line/50 pt-2 text-[0.8125rem]">
            {changes.map((c) => (
              <div key={c.label} className="contents">
                <dt className="text-muted">{c.label}</dt>
                <dd className="font-semibold text-gold">{c.text}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <p className="mt-2 text-[0.8125rem] text-muted">
          {got ? `Every ${TOWERS[kind].name} has it tonight.` : `Every ${TOWERS[kind].name} gets it, and every one you build later tonight.`}
        </p>
      </div>
    </div>,
    document.body,
  );
}

/**
 * The back room, as a tab on the side of the board. Upgrades belong to a tower kind: buying one
 * gives it to every tower of that kind, now and for the rest of the night. Each kind has its own
 * price (40, then 30 more per upgrade it has), and you can buy them only between waves.
 */
export function BackRoomTab({ api, onGesture, docked = false, compact = false, keyHint = false }: ScreenProps & { docked?: boolean; compact?: boolean; keyHint?: boolean }) {
  const hud = api.world.hud;
  const kind = hud.workshop;
  /** Which build tab's kinds are folded open (one at a time); null = follow the kind being shown. */
  const [openTab, setOpenTab] = useState<string | null>(null);
  const [shownFor, setShownFor] = useState<TowerKind | null>(kind);
  /** The upgrade under the pointer (or focused): its card shows beside the back room, its reach on the board. */
  const [hovered, setHovered] = useState<Hovered | null>(null);
  const hoverMod = (id: ModId | null, el?: Element, owned = false) => {
    setHovered(id && el ? { id, rect: el.getBoundingClientRect() } : null);
    api.shopHover(id && !owned ? id : null);
  };
  // When the back room switches kind from outside (Upgrades on a cannon), open that kind's tab.
  if (shownFor !== kind) {
    setShownFor(kind);
    setOpenTab(null);
    setHovered(null);
  }

  if (compact) {
    // Phones: a small button in the build bar's tab row, so nothing sits on the board. The panel opens over the board as usual.
    if (kind != null) return null;
    return (
      <button
        type="button"
        data-board-controls
        data-backroom-button
        title={keyHint ? "Back room (B): upgrade every tower of a kind" : "Back room: upgrade every tower of a kind"}
        data-brass
        className="b-btn b-btn-gilt relative flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border border-brass bg-[#2c1a20] px-3 text-sm leading-tight font-semibold text-gold"
        onClick={() => {
          onGesture();
          tone(200, 0.06, "triangle", 0.03);
          api.openShop();
        }}
      >
        <Wrench className="size-4" aria-hidden="true" />
        Back room
        {/* In the corner, so it takes no room (a touch screen hides every kbd). */}
        {keyHint ? <kbd className="absolute top-1 right-1 rounded border border-line px-1 font-sans text-[0.6875rem] font-normal text-muted">B</kbd> : null}
      </button>
    );
  }
  if (kind == null && docked) {
    // Wide layout: the column waits with a plain button at its top.
    return (
      <button
        type="button"
        data-board-controls
        title="Back room (B): upgrade every tower of a kind"
        data-brass
        className="b-btn b-btn-gilt flex w-full items-center gap-2.5 rounded-xl border border-[#c6a15a] bg-[#2c1a20]/95 px-3.5 py-3.5 text-left text-gold shadow-[0_0_14px_rgba(198,161,90,0.3)] hover:bg-[#3a242c]"
        onClick={() => {
          onGesture();
          tone(200, 0.06, "triangle", 0.03);
          api.openShop();
        }}
      >
        <Wrench className="size-5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold">Back room</span>
          <span className="block text-[0.8125rem] text-muted">Upgrade every tower of a kind</span>
        </span>
        <kbd className="rounded border border-line px-1 font-sans text-[0.6875rem] text-muted">B</kbd>
      </button>
    );
  }
  if (kind == null) {
    return (
      <button
        type="button"
        data-board-controls
        title="Back room (B): upgrade every tower of a kind"
        data-brass
        className="b-btn b-btn-gilt b-side absolute top-1/2 right-0 z-10 flex max-h-[calc(100%-0.5rem)] -translate-y-1/2 flex-col items-center gap-2.5 overflow-hidden rounded-l-xl border border-r-0 border-[#c6a15a] bg-[#2c1a20]/95 px-3 py-6 text-gold shadow-[0_0_14px_rgba(198,161,90,0.35)] hover:bg-[#3a242c] sm:right-3"
        onClick={() => {
          onGesture();
          tone(200, 0.06, "triangle", 0.03);
          api.openShop();
        }}
      >
        <Wrench className="size-6" aria-hidden="true" />
        <span className="text-base font-semibold tracking-wide [writing-mode:vertical-rl]">Back room</span>
        <kbd className="hidden rounded border border-line px-1 font-sans text-[0.6875rem] text-muted sm:block">B</kbd>
      </button>
    );
  }

  // The same tabs as the build bar (Damage, Control, Support, Trick, Heavy), each folding open to
  // its kinds that take upgrades. Keeper towers have none, so their tab isn't here.
  const has = (k: TowerKind) =>
    fittingsFor(k).length > 0 && (TRICK_LEVEL[k] ?? 0) <= hud.runLevel && (hud.night !== "draft" || hud.drafted.includes(k));
  const tabs = groupsFor(hud.hero)
    .map((g) => ({ ...g, kinds: g.kinds.filter(has) }))
    .filter((g) => g.kinds.length > 0);
  const open = openTab ?? groupOf(kind).id;
  const built = (k: TowerKind) => api.world.towers.filter((t) => t.kind === k).length;
  const owned = hud.fitted[kind] ?? [];
  const price = api.shopPriceFor(kind);
  const between = hud.phase === "prep";
  const count = api.world.towers.filter((t) => t.kind === kind).length;

  const chip = (k: TowerKind) => {
    const fitted = hud.fitted[k]?.length ?? 0;
    return (
      <button
        key={k}
        type="button"
        title={`${TOWERS[k].name}${fitted ? ` · ${fitted} upgrade${fitted > 1 ? "s" : ""}` : ""}`}
        aria-pressed={k === kind}
        className={`relative size-11 shrink-0 p-0.5 ${k === kind ? BRASS.cardOn : BRASS.card}`}
        onClick={() => {
          onGesture();
          api.shopKind(k);
        }}
      >
        <TowerArt kind={k} lit={k === kind || built(k) > 0} className="h-full w-full" />
        {built(k) ? (
          <span className="absolute -bottom-1 -left-1 rounded border border-line bg-ink px-0.5 text-[0.75rem] leading-tight text-parchment">×{built(k)}</span>
        ) : null}
        {fitted > 0 ? (
          <span className="b-good absolute -top-1 -right-1 grid size-4 place-items-center rounded-full border border-current bg-ink text-[0.6875rem] leading-none font-bold">
            {fitted}
          </span>
        ) : null}
      </button>
    );
  };
  const fittings = fittingsFor(kind);

  return (
    <aside
      data-board-controls
      data-brass
      aria-label="Back room"
      // Phones: a sheet up from the bottom, so the carpet above stays in view. Wider: a 20rem panel down the
      // right side. Wide layout: it fills its own column beside the board.
      className={
        docked
          ? "b-rail b-bench flex h-full min-h-0 w-full flex-col overflow-hidden rounded-xl"
          : "b-rail b-bench absolute inset-x-0 bottom-0 z-10 flex max-h-[58%] touch:top-0 touch:max-h-none flex-col overflow-hidden rounded-t-xl shadow-2xl sm:inset-x-auto sm:inset-y-0 sm:right-3 sm:max-h-none sm:w-[20rem] sm:max-w-[calc(100%-1.5rem)] sm:rounded-t-none sm:rounded-r-xl"
      }
    >
      <div className="b-head flex items-start gap-2 border-b px-3 py-2 phoneland:py-0.5">
        <div className="min-w-0 flex-1 self-center">
          <h2 className="font-display text-lg leading-tight font-semibold text-gold">Back room</h2>
          <p className="text-[0.8125rem] leading-snug text-muted phoneland:hidden">Upgrades every tower of a kind, and any you build later.</p>
        </div>
        <button
          type="button"
          title="Close (B or Esc)"
          className={`${BRASS.button} grid size-8 touch:size-11 shrink-0 place-items-center`}
          onClick={() => {
            onGesture();
            hoverMod(null);
            api.closeShop();
          }}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2.5 py-2.5 break-words" onScroll={() => hovered && hoverMod(null)}>
        {/* Touch: every kind in one strip at the top, so the upgrades you buy come right under it. */}
        <div className="b-flat -mx-2.5 -mt-2.5 mb-2.5 hidden gap-1.5 overflow-x-auto px-3 pt-2 pb-2 touch:flex phoneland:mb-1.5 phoneland:pt-1.5" role="group" aria-label="Tower kinds">
          {tabs.flatMap((g) => g.kinds).map(chip)}
        </div>
        <div className="mb-2.5 flex flex-col gap-1 touch:hidden">
          {tabs.map((g) => {
            const isOpen = open === g.id;
            const onFloor = g.kinds.reduce((n, k) => n + built(k), 0);
            return (
              <div key={g.id} className={`${BRASS.panel} ${isOpen ? "border-brass" : ""}`}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left"
                  onClick={() => {
                    onGesture();
                    setOpenTab(isOpen ? "" : g.id);
                  }}
                >
                  <span className={`text-sm font-semibold ${isOpen || g.id === groupOf(kind).id ? "text-gold" : ""}`}>{g.name}</span>
                  <span className="text-[0.8125rem] text-muted">{onFloor ? `${onFloor} on the floor` : ""}</span>
                  <ChevronDown className={`ml-auto size-4 text-muted transition-transform motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
                {isOpen ? <div className="flex flex-wrap gap-1.5 px-2 pt-1 pb-2.5">{g.kinds.map(chip)}</div> : null}
              </div>
            );
          })}
        </div>

        {/* The kind on the bench, and how far along it is. */}
        <div className={`${BRASS.panel} flex items-center gap-2.5 p-1.5 phoneland:py-0.5`}>
          <TowerArt kind={kind} lit className="h-14 w-20 shrink-0 px-1.5 py-1 phoneland:h-9 phoneland:w-12" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-base leading-tight font-semibold">{TOWERS[kind].name}</p>
            <p className="text-[0.8125rem] leading-snug text-muted">
              {count ? `${count} on the floor` : "None built yet"} · {owned.length} of {fittings.length} upgrades
            </p>
          </div>
        </div>
        {hovered ? <FittingCard api={api} kind={kind} hovered={hovered} got={owned.includes(hovered.id)} price={price} /> : null}

        {/* During a wave the bench is shut: said once, before the prices. */}
        {between ? null : (
          <p className="b-note mt-2 flex items-center gap-1.5 text-[0.8125rem] leading-snug font-semibold text-gold">
            <Lock className="size-3.5 shrink-0" aria-hidden="true" />
            You can look now; buying opens when the wave is over.
          </p>
        )}
        <div className="mt-2 flex flex-col gap-2 phoneland:mt-1.5 phoneland:gap-1.5">
          {fittings.map((mod, i) => {
            const got = owned.includes(mod.id);
            const short = !got && hud.seeds < price;
            const buy = !got && between && !short;
            return (
              <button
                key={mod.id}
                type="button"
                data-state={got ? "owned" : buy ? "buy" : short ? "short" : "shut"}
                onPointerEnter={(e) => hoverMod(mod.id, e.currentTarget, got)}
                onPointerLeave={() => hoverMod(null)}
                onFocus={(e) => hoverMod(mod.id, e.currentTarget, got)}
                onBlur={() => hoverMod(null)}
                aria-disabled={got || !between || short}
                className="b-fit"
                onClick={() => {
                  onGesture();
                  if (got) return;
                  if (between && !short) tone(280, 0.08, "triangle", 0.04);
                  api.pickMod(mod.id);
                }}
              >
                <FittingArt kind={kind} id={mod.id} lit={got || buy} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-tight font-semibold">{mod.name}</span>
                  <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted">{mod.blurb}</span>
                </span>
                <span className="b-tag">
                  {got ? (
                    <span className="b-good flex items-center gap-1 text-[0.8125rem] font-semibold">
                      <Check className="size-4" aria-hidden="true" />
                      Owned
                    </span>
                  ) : (
                    <>
                      <Price price={price || "Free"} lit={!short} plate className="text-[0.9375rem]" />
                      {short ? <span>{price - hud.seeds} short</span> : null}
                      <kbd data-keycap className="hidden font-sans text-[0.6875rem] sm:block">{i + 1}</kbd>
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        {between ? <p className="b-note mt-2 text-[0.8125rem] leading-snug text-muted">Each upgrade for this kind raises only this kind's next price.</p> : null}
      </div>
    </aside>
  );
}
