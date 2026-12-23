import { useEffect, useRef, useState, type ReactNode, type SVGProps } from "react";
import { Lock } from "lucide-react";
import { TowerIcon } from "@/components/TowerIcon";
import type { TowerKind, World } from "@/game/engine";
import { lowMode } from "@/game/drawRoom";

/**
 * Brass and Lamplight, the parts every gameplay screen is made of, desktop and phone: panel, button, icon button,
 * tab, tower card and price. What they look like is in brass.css; sizes belong to whoever places them.
 */
export const BRASS = {
  panel: "b-panel",
  /** Bare wood between the panels. No words straight on it. */
  rail: "b-rail",
  note: "b-note",
  button: "b-btn",
  buttonOn: "b-btn b-btn-on",
  buttonGilt: "b-btn b-btn-gilt",
  /** The one thing to press next. */
  buttonGold: "b-gold",
  tab: "b-tab",
  tabOn: "b-tab b-tab-on",
  card: "b-card",
  cardOn: "b-card b-card-on",
} as const;

/**
 * For <main>: which materials the room calls for (before a night it's always lamplight), and whether a weak phone
 * goes without the trimmings. data-still: Settings' "Reduce motion" (which starts as the system's own preference).
 */
export function brassLook(world: World, night = true) {
  return { "data-look": night && world.hud.map === "meridian" ? "corporate" : "lamplight", "data-low": lowMode() ? "" : undefined, "data-still": world.reduced ? "" : undefined };
}

/** Seeds: the money. */
export function SeedIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M9 2c3.6 4.4 6 8.2 6 12a6 6 0 0 1-12 0C3 10.2 5.4 6.4 9 2z" />
      <path opacity=".6" d="M18.5 9c2 2.6 3.5 5 3.5 7.300a3.6 3.6 0 0 1-6.6 2c1-1.4 1.5-2.9 1.5-4.5 0-.9-.1-1.7-.3-2.500z" />
    </svg>
  );
}

/** Stacks: a book with a heart on it. */
export function StackIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true" {...props}>
      <path d="M5 2h14a1.5 1.5 0 0 1 1.5 1.500V17H6a1.5 1.5 0 0 0 0 3h14.500v2H6a3.5 3.5 0 0 1-3.5-3.500v-14A2.5 2.5 0 0 1 5 2zm7 12.2 4-4a2.5 2.5 0 0 0-3.5-3.500l-.5.5-.5-.5A2.5 2.5 0 0 0 8 10.200z" />
    </svg>
  );
}

/** A price in seeds, bright when you have them; or, in words, why there isn't one ("Wave 6", "Built"). */
export function Price({ price, lit, plate = false, className = "" }: { price: ReactNode; lit: boolean; plate?: boolean; className?: string }) {
  const words = typeof price !== "number";
  return (
    <span className={`b-price ${plate ? "b-plate" : ""} ${className}`} data-lit={lit && !words ? "" : undefined} data-words={words ? "" : undefined}>
      {words ? null : <SeedIcon />}
      <span className="truncate">{price}</span>
      {words ? null : <span className="sr-only"> seeds</span>}
    </span>
  );
}

/** True for a moment after `lit` turns on: the lamp flickers when a tower comes within reach, not when its tab opens. */
function useFresh(lit: boolean) {
  const was = useRef(lit);
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    setFresh(lit && !was.current);
    was.current = lit;
  }, [lit]);
  return fresh;
}

/** A tower's picture under its lamp. */
export function TowerArt({ kind, lit, locked = false, className = "" }: { kind: TowerKind; lit: boolean; locked?: boolean; className?: string }) {
  const fresh = useFresh(lit);
  return (
    <span className={`b-art ${className}`} data-lit={lit ? "" : undefined} data-dark={lit ? undefined : ""} data-fresh={fresh ? "" : undefined}>
      <TowerIcon kind={kind} className={locked ? "grayscale" : ""} />
      {locked ? <Lock className="absolute top-1/2 left-1/2 size-5 -translate-x-1/2 -translate-y-1/2 text-gold" aria-hidden="true" /> : null}
    </span>
  );
}

/** Where a phone's card may break a one-word name (a hyphen shows only if it does). */
const SOFT_BREAK: Record<string, string> = { Bookworm: "Book\u00adworm", Boomerang: "Boom\u00aderang", Quackmission: "Quack\u00admission", Catalogue: "Cata\u00adlogue", Trebuchet: "Trebu\u00adchet", Telescope: "Tele\u00adscope", Underlings: "Under\u00adlings", Cauldron: "Caul\u00addron" };

/**
 * A tower to build. "row": the wide layout's column, picture at the left. "tile": the bar under the board.
 * "phone": the phone's build area.
 */
export function TowerCard({
  shape,
  kind,
  name,
  stat,
  role,
  price,
  on,
  dim,
  locked,
  title,
  slot,
  onClick,
}: {
  shape: "row" | "tile" | "phone";
  kind: TowerKind;
  name: string;
  stat?: ReactNode;
  role?: string;
  price: ReactNode;
  on: boolean;
  dim: boolean;
  locked: boolean;
  title: string;
  /** Its number key. */
  slot?: number;
  onClick: () => void;
}) {
  const art = { kind, lit: !dim, locked };
  const button = { type: "button" as const, "aria-pressed": on, title, "data-tower-card": kind, onClick };
  const look = on ? BRASS.cardOn : BRASS.card;
  const key = slot == null ? null : (at: string) => (
    <span data-keycap className={`absolute text-[0.6875rem] text-muted ${at}`}>
      {slot + 1}
    </span>
  );
  if (shape === "row")
    return (
      <button {...button} className={`flex h-[clamp(4.25rem,9.2vh,5.25rem)] min-w-0 shrink-0 items-center gap-2.5 px-1.5 py-1 text-left ${look}`}>
        {key?.("top-1 right-2")}
        <TowerArt {...art} className="h-full w-[5.5rem] shrink-0 phoneland:w-12" />
        <span className="block min-w-0 flex-1">
          <span className="block truncate pr-3 text-[0.9375rem] leading-tight font-semibold">{name}</span>
          <span className="block truncate text-[0.8125rem] leading-tight">{stat}</span>
          <span className="flex min-w-0 items-center justify-between gap-2">
            <span className="min-w-0 truncate text-[0.8125rem] leading-tight text-muted">{role}</span>
            <Price price={price} lit={!dim} plate className="shrink-0 text-base leading-tight" />
          </span>
        </span>
      </button>
    );
  if (shape === "tile")
    return (
      <button {...button} className={`b-tile h-full min-w-0 px-1 py-0.5 text-center ${look}`}>
        {key?.("top-0.5 left-1.5 z-10 hidden sm:block")}
        <span className="b-tile-in">
          <TowerArt {...art} />
          <span className="block min-w-0 flex-1">
            <span className="block truncate text-[0.8125rem] leading-tight font-semibold max-[359px]:text-xs max-[359px]:tracking-tight">{name}</span>
            <span className="block truncate text-[0.8125rem] leading-tight max-[359px]:text-xs max-[359px]:tracking-tight">{stat}</span>
            <Price price={price} lit={!dim} className="text-sm leading-tight max-[359px]:text-xs" />
          </span>
        </span>
      </button>
    );
  // Long names break in two at a sensible place. Upright, on a screen too narrow for one line, the name takes the numbers' line.
  const narrow = name.length > 11 ? "max-[429px]:hidden" : name.length > 10 ? "max-[389px]:hidden" : name.length > 8 ? "max-[359px]:hidden" : "";
  return (
    <button {...button} className={`min-h-11 min-w-0 py-0.5 text-center ${look}`}>
      <TowerArt {...art} className="h-8 [@media(max-height:380px)]:h-[1.6875rem]" />
      <span className={`block text-xs leading-tight font-semibold ${name.length > 7 ? "tracking-[-0.055em]" : "tracking-tight"}`}>{SOFT_BREAK[name] ?? name}</span>
      {stat != null ? <span className={`block truncate text-xs leading-tight tracking-tight ${narrow}`}>{stat}</span> : null}
      <span className="flex justify-center"><Price price={price} lit={!dim} className={`leading-tight ${stat != null ? "text-xs" : "text-[0.8125rem]"}`} /></span>
    </button>
  );
}
