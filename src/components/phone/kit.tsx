import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { TowerIcon } from "@/components/TowerIcon";
import type { TowerKind } from "@/game/engine";

/**
 * The phone screen's building blocks. Every panel, button, tab, tower card and price in the phone layout is one of
 * these, and every colour, border and corner they have is in PHONE below: a new look goes in here and nowhere else.
 * Sizes that make the layout work (44 px targets) are kept apart from the look, in the components.
 */
export const PHONE = {
  panel: "rounded-lg border border-line bg-ink/92",
  /** The rails themselves, behind the panels. */
  rail: "bg-ink",
  button: "rounded-lg border border-line/70 bg-panel text-parchment",
  buttonOn: "rounded-lg border border-[#c6a15a] bg-[#3a242c] text-gold",
  /** The room's own business: the Back room. */
  buttonGilt: "rounded-lg border border-[#c6a15a] bg-[#2c1a20] text-gold",
  /** The one thing to press next: Start wave. */
  buttonGold: "rounded-lg bg-[linear-gradient(180deg,#d4b06a_0%,#8d6730_100%)] text-ink",
  tab: "rounded-md bg-ink text-muted",
  tabOn: "rounded-md bg-[#3a242c] text-gold ring-1 ring-[#c6a15a] ring-inset",
  card: "rounded-lg border border-line/70 bg-panel",
  cardOn: "rounded-lg border border-[#c6a15a] bg-[#3a242c]",
  price: "text-muted",
  number: "font-display font-semibold",
  heading: "font-display font-semibold text-gold",
  small: "text-xs leading-tight",
} as const;

type Look = "plain" | "on" | "gilt" | "gold";
const LOOK: Record<Look, string> = { plain: PHONE.button, on: PHONE.buttonOn, gilt: PHONE.buttonGilt, gold: PHONE.buttonGold };

export function PhonePanel({ className = "", children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={`${PHONE.panel} ${className}`}>
      {children}
    </div>
  );
}

/** Never smaller than 44 × 44 px. */
export function PhoneButton({
  look = "plain",
  label,
  className = "",
  children,
  ...rest
}: { look?: Look; label?: string; className?: string; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={label} {...rest} className={`relative flex min-h-11 min-w-11 items-center justify-center gap-1 text-sm leading-tight font-semibold ${LOOK[look]} ${className}`}>
      {children}
    </button>
  );
}

export function PhoneTab({ on, name, onClick }: { on: boolean; name: string; onClick: () => void }) {
  return (
    <button type="button" role="tab" aria-selected={on} className={`h-11 min-w-11 px-0 text-center text-xs font-semibold tracking-tight ${on ? PHONE.tabOn : PHONE.tab}`} onClick={onClick}>
      {name}
    </button>
  );
}

export function PhonePrice({ children }: { children: ReactNode }) {
  return <span className={`block truncate ${PHONE.small} ${PHONE.price}`}>{children}</span>;
}

/** A tower to build: its picture, name, a line of numbers where there's room, and its price (or why it's shut). */
export function PhoneTowerCard({
  kind,
  name,
  stat,
  price,
  on,
  dim,
  locked,
  title,
  onClick,
}: {
  kind: TowerKind;
  name: string;
  stat?: ReactNode;
  price: ReactNode;
  on: boolean;
  dim: boolean;
  locked: boolean;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={title}
      data-tower-card={kind}
      className={`min-h-11 min-w-0 px-0.5 py-1 text-center ${on ? PHONE.cardOn : PHONE.card}`}
      onClick={onClick}
    >
      {/* Only what's on the card fades: the board can lie behind it. */}
      <span className={`block ${dim ? "opacity-55" : ""}`}>
      <span className="relative block">
        <TowerIcon kind={kind} className={`mx-auto block h-7 w-full ${locked ? "grayscale" : ""}`} />
        {locked ? <Lock className="absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 text-gold" aria-hidden="true" /> : null}
      </span>
      <span className={`mt-0.5 block truncate font-semibold tracking-tight ${PHONE.small}`}>{name}</span>
      {stat != null ? <span className={`block truncate ${PHONE.small}`}>{stat}</span> : null}
      <PhonePrice>{price}</PhonePrice>
      </span>
    </button>
  );
}
