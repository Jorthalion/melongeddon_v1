import {
  Bug,
  Coins,
  Copy,
  Crosshair,
  Droplet,
  Flame,
  Hourglass,
  Maximize2,
  Moon,
  MoveHorizontal,
  Snowflake,
  Sparkles,
  Sun,
  Swords,
  Timer,
  type LucideIcon,
} from "lucide-react";
import type { ModId, TowerKind } from "@/game/engine";
import { asset } from "@/lib/asset";
import { TowerArt } from "@/components/brass";

const REACH = MoveHorizontal;
const PACE = Timer;
const POWER = Swords;
const WIDE = Maximize2;
const LASTS = Hourglass;

/** What an upgrade changes, as a small mark: its reach, its pace, its power… */
const MARK: Record<ModId, LucideIcon> = {
  reach: REACH,
  arc: REACH,
  flare: REACH,
  loud: REACH,
  bigpipes: REACH,
  longsheet: REACH,
  haste: PACE,
  overtime: PACE,
  drip: PACE,
  closing: PACE,
  crescendo: PACE,
  mimicstep: Copy,
  ripe: POWER,
  heavy: POWER,
  venom: POWER,
  whetstone: POWER,
  scar: POWER,
  terrors: POWER,
  wide: WIDE,
  spread: WIDE,
  batch: WIDE,
  wick: WIDE,
  shrapnel: WIDE,
  cling: LASTS,
  lasting: LASTS,
  hold: LASTS,
  wetink: LASTS,
  indelible: LASTS,
  barbs: LASTS,
  record: LASTS,
  chill: Snowflake,
  deepfreeze: Snowflake,
  blackice: Snowflake,
  hotter: Flame,
  wildfire: Flame,
  bright: Sun,
  swarm: Bug,
  doubleshift: Copy,
  shared: Copy,
  pierce: Crosshair,
  grit: Crosshair,
  virulent: Droplet,
  heavyfumes: Droplet,
  deephours: Moon,
  meeting: Moon,
  loam: Coins,
  billable: Coins,
  fertile: Sparkles,
  dressing: Sparkles,
};

/** Upgrades about what the tower throws, or what that does, show it; the rest show the tower. */
const PAINTED: Partial<Record<ModId, string>> = {
  ripe: asset("sprites/shot-melon.webp"),
  chill: asset("sprites/shot-ice.webp"),
  shrapnel: asset("sprites/shot-ice.webp"),
  deepfreeze: asset("sprites/fx-ice-block.webp"),
  wide: asset("sprites/shot-mortar.webp"),
  heavy: asset("sprites/shot-mortar.webp"),
  lasting: asset("sprites/fx-flame-tongues.webp"),
  hotter: asset("sprites/shot-fire.webp"),
  wildfire: asset("sprites/shot-fire.webp"),
  longsheet: asset("sprites/fly-sheet.webp"),
};

/** A Back room upgrade's picture under its lamp, lit when it's yours or you can buy it. */
export function FittingArt({ kind, id, lit }: { kind: TowerKind; id: ModId; lit: boolean }) {
  const src = PAINTED[id];
  const Mark = MARK[id] ?? Sparkles;
  return (
    <span className="b-fit-art">
      {src ? (
        <span className="b-art" data-lit={lit ? "" : undefined} data-dark={lit ? undefined : ""}>
          <img src={src} alt="" />
        </span>
      ) : (
        <TowerArt kind={kind} lit={lit} />
      )}
      <span className="b-boss" aria-hidden="true">
        <Mark strokeWidth={2.2} />
      </span>
    </span>
  );
}
