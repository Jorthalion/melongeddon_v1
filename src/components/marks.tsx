import { ArrowDownToLine, Bug, ChevronsRight, CloudRain, Coins, Crown, DoorOpen, Flame, Gem, Package, Shield, ShieldHalf, Shuffle, Split, Truck, Undo2, type LucideIcon } from "lucide-react";
import type { WarningId } from "@/game/warnings";

export type MarkId = WarningId | "seeds" | "chute" | "mixed" | "room";

/** One shape per mark, so none is told by its colour alone. */
const ICON: Record<MarkId, LucideIcon> = {
  boss: Crown,
  shell: Shield,
  husk: ShieldHalf,
  damp: CloudRain,
  pit: Gem,
  boxed: Package,
  tank: Truck,
  para: ArrowDownToLine,
  gall: Bug,
  split: Split,
  raw: Flame,
  fast: ChevronsRight,
  seeds: Coins,
  chute: Undo2,
  mixed: Shuffle,
  room: DoorOpen,
};

/** A mark's picture. Decoration: the words are always beside it, or in the button's name. */
export function MarkIcon({ id, className = "size-3.5" }: { id: MarkId; className?: string }) {
  const Icon = ICON[id];
  return <Icon data-mark={id} className={`shrink-0 ${className}`} aria-hidden="true" />;
}
