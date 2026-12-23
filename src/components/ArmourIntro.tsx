import { useEffect, useRef, useState } from "react";
import { ARMOURS, ARMOUR_LEVEL, ARMOUR_TEXT, type ArmourId, type MapId } from "@/game/engine";
import { Lock } from "lucide-react";
import { BRASS } from "@/components/brass";
import { KEEPERS } from "@/components/keeperCards";
import { RoomPicture } from "@/components/RoomPicture";

/** How long the chosen card glows before the night starts. */
const WEAR_MS = 550;

/** Small drawn marks for each armour: a helm, scales, a glowing seam, a saddle-cloak. Blue and gold, the Dragon Knight's colours. */
function ArmourMark({ armour }: { armour: ArmourId }) {
  const common = { width: 34, height: 34, viewBox: "0 0 34 34", "aria-hidden": true } as const;
  if (armour === "azure")
    return (
      <svg {...common}>
        <path d="M7 15a10 10 0 0 1 20 0v9l-4 6H11l-4-6Z" fill="#2c4f8f" stroke="#e6c36a" strokeWidth="1.8" />
        <path d="M10 17h14" stroke="#0e1a33" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M17 5c3 0 6 2 7 5" stroke="#8fc0ff" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M17 20v8" stroke="#e6c36a" strokeWidth="1.4" opacity=".7" />
      </svg>
    );
  if (armour === "dragonscale")
    return (
      <svg {...common}>
        {[
          [9, 10],
          [17, 10],
          [25, 10],
          [13, 17],
          [21, 17],
          [9, 24],
          [17, 24],
          [25, 24],
        ].map(([x, y]) => (
          <path key={`${x},${y}`} d={`M${x - 4} ${y - 3}q4 8 8 0`} fill="#3a6fc4" stroke="#e6c36a" strokeWidth="1.3" />
        ))}
      </svg>
    );
  if (armour === "ember")
    return (
      <svg {...common}>
        <path d="M8 6h18l-2 22-7 4-7-4Z" fill="#1d1a22" stroke="#4d4a58" strokeWidth="1.6" />
        <path d="M17 7v22M10 15h14" stroke="#6fb6ff" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M17 13c-3 3-2 6 0 8 2-2 3-5 0-8Z" fill="#8fd0ff" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M4 22c6-10 20-10 26 0-4-2-8-2-13 6-5-8-9-8-13-6Z" fill="#24406e" stroke="#e6c36a" strokeWidth="1.5" />
      <path d="M9 13l4-6 2 5M25 13l-4-6-2 5" fill="none" stroke="#8fc0ff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="17" cy="16" r="2.2" fill="#e6c36a" />
    </svg>
  );
}

/**
 * Sir Michael's intro: the board, four armour cards, and "Wear it". Picking a card (click or 1–4)
 * selects it; Wear it (or Enter) puts it on and starts the night. Armours not yet open for his level
 * show the level they open at and can't be picked. Esc goes back to setup.
 */
export function ArmourIntro({
  map,
  title,
  kicker,
  isOpen,
  onWear,
  onBack,
}: {
  map: MapId;
  title: string;
  kicker: string;
  isOpen: (armour: ArmourId) => boolean;
  onWear: (armour: ArmourId) => void;
  onBack: () => void;
}) {
  const [picked, setPicked] = useState<ArmourId | null>(null);
  const [worn, setWorn] = useState<ArmourId | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const wear = (armour: ArmourId | null) => {
    if (!armour || worn || !isOpen(armour)) return;
    setWorn(armour);
    timer.current = window.setTimeout(() => onWear(armour), WEAR_MS);
  };

  // A phone's list can scroll: the picked armour comes into view.
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (picked) list.current?.querySelector(`[data-armour="${picked}"]`)?.scrollIntoView({ block: "nearest" });
  }, [picked]);

  // Keys: 1–4 pick, Enter puts on the picked armour. (The game's own key map leaves these to this screen.)
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const i = ["1", "2", "3", "4"].indexOf(ev.key);
      if (i >= 0 && !worn) {
        ev.preventDefault();
        if (isOpen(ARMOURS[i])) setPicked(ARMOURS[i]);
      } else if (ev.key === "Enter" && picked) {
        // The focused Wear button works through its own click. Anywhere else, Enter puts on the picked armour.
        const target = ev.target as HTMLElement | null;
        if (target?.dataset?.wear != null) return;
        ev.preventDefault();
        wear(picked);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div data-brass className={`b-intro ${BRASS.rail} absolute inset-0 z-20`}>
      <RoomPicture map={map} />
      <div className="b-armour b-case">
        <div className="b-armour-face text-center portrait:text-left">
          <img src={KEEPERS.find((k) => k.id === "michael")!.portrait} alt="" />
          <div>
            <p className="text-xs tracking-[0.18em] text-gold uppercase phoneland:hidden">{kicker}</p>
            <h1 className="mt-0.5 font-display text-2xl leading-tight font-semibold phoneland:mt-0 phoneland:text-lg">{title}</h1>
            <p className="mt-0.5 text-sm leading-snug text-muted">Choose his armour for the night.</p>
          </div>
        </div>
        <div ref={list} role="radiogroup" aria-label="Sir Michael's armour" className="b-armour-list">
          {ARMOURS.map((armour, i) => {
            const text = ARMOUR_TEXT[armour];
            const open = isOpen(armour);
            return (
              <button
                key={armour}
                type="button"
                role="radio"
                aria-checked={picked === armour}
                aria-disabled={!open}
                data-armour={armour}
                data-locked={open ? undefined : ""}
                data-worn={worn === armour ? "" : undefined}
                disabled={worn != null || !open}
                title={open ? text.look : `Opens at Sir Michael's level ${ARMOUR_LEVEL[armour]}`}
                onClick={() => open && setPicked(armour)}
                className={`b-choice relative flex min-h-11 min-w-0 items-start gap-3 px-3 py-2.5 text-left max-sm:flex-col max-sm:gap-1 max-sm:px-2.5 phoneland:gap-2 phoneland:p-2 ${open ? "cursor-pointer" : "cursor-not-allowed"} ${worn != null && worn !== armour ? "opacity-40" : ""}`}
              >
                <kbd data-keycap className="absolute top-1.5 right-1.5 rounded border border-line px-1.5 text-[0.6875rem] leading-4 text-muted">{i + 1}</kbd>
                <span className="relative shrink-0">
                  <span className={open ? "" : "opacity-40 grayscale"}>
                    <ArmourMark armour={armour} />
                  </span>
                  {open ? null : <Lock className="absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 text-gold" aria-hidden="true" />}
                </span>
                {/* min-w-0 and the phone stack: "Dragonscale Mail" spilled out of its card on 320–390 px phones. */}
                <span className="block min-w-0 break-words">
                  <span className="block font-display text-lg leading-tight font-semibold max-sm:text-base sm:pr-5 phoneland:pr-0 phoneland:text-base">{text.name}</span>
                  <span className="block text-xs text-muted italic [@media(max-height:680px)]:hidden">“{text.said}”</span>
                  {open ? (
                    <span className="mt-1 block text-[0.8125rem] leading-snug font-semibold">
                      <span className="b-good block">{text.gain}</span>
                      <span className="block text-flesh">{text.cost}</span>
                    </span>
                  ) : (
                    <span className="mt-1 block text-[0.8125rem] font-semibold">Opens at level {ARMOUR_LEVEL[armour]}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        <div className="b-armour-go grid grid-cols-2 gap-2 max-sm:grid-cols-1 phoneland:grid-cols-1">
          <button
            type="button"
            data-wear=""
            disabled={!picked || worn != null}
            onClick={() => wear(picked)}
            className={`${BRASS.buttonGold} min-h-12 w-full px-2 py-1 text-base leading-tight font-semibold sm:order-2 phoneland:order-none phoneland:min-h-11`}
          >
            {worn ? "Buckled on." : picked ? `Wear it: ${ARMOUR_TEXT[picked].name}` : "Pick an armour"}
            {picked && !worn ? <span data-keycap className="ml-2 text-xs font-normal opacity-70">Enter</span> : null}
          </button>
          <button type="button" disabled={worn != null} className={`${BRASS.button} min-h-11 w-full px-3 text-sm`} onClick={onBack}>
            Back to setup
          </button>
        </div>
      </div>
    </div>
  );
}
