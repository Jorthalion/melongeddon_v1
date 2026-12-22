import type { ReactNode } from "react";
import { BRASS, TowerCard } from "@/components/brass";

/**
 * The phone screen's building blocks. Every panel, button, tab, tower card and price in the phone layout is one of
 * these. They are the desktop's own parts (components/brass.tsx, brass.css) at a thumb's size: a new look goes in there.
 * Sizes that make the layout work (44 px targets) are kept apart from the look, in the components.
 */
export const PHONE = {
  ...BRASS,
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

/** A tower to build: its picture, name, a line of numbers where there's room, and its price (or why it's shut). */
export function PhoneTowerCard(props: Omit<Parameters<typeof TowerCard>[0], "shape" | "slot" | "role">) {
  return <TowerCard shape="phone" {...props} />;
}
