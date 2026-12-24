import type { World } from "./engine.ts";

type Fruit = World["enemies"][number];

/** The parts of a fruit the defeat card needs, as it was when it reached the door (true ones only). */
const MARKS = ["boss", "mini", "matriarch", "general", "gosling", "leader", "tank", "boxed", "para", "pit", "gall", "borrower", "bread", "wrapped"] as const;

/** One fruit that reached the door. */
export type Leak = Pick<Fruit, "kind"> &
  Partial<Pick<Fruit, (typeof MARKS)[number] | "native">> & {
    /** Armour still on it: "rind" only while the shell was whole. */
    guard?: "rind" | "husk" | "damp";
    /** Share of its health left, 0 to 1. */
    left: number;
    /** Stacks it took (0: absorbed, or it took seeds instead). */
    lost: number;
  };

export interface LeakLog {
  /** 1-based, as shown. */
  wave: number;
  leaks: Leak[];
}

/** Write a fruit down as it reaches the door. Reads the fruit, changes only the log. */
export function noteLeak(log: LeakLog | null, e: Fruit): Leak | null {
  if (!log) return null;
  const leak: Leak = { kind: e.kind, left: Math.max(0, Math.min(1, e.maxHp > 0 ? e.hp / e.maxHp : 0)), lost: 0 };
  for (const m of MARKS) if (e[m]) (leak as Record<string, unknown>)[m] = true;
  if (e.native) leak.native = e.native;
  if ((e.guard === "rind" && e.shell > 0) || e.guard === "husk" || e.guard === "damp") leak.guard = e.guard;
  log.leaks.push(leak);
  return leak;
}

/** Which of the Siege's own it was, as the Coming up groups name them. */
export const siegeOfLeak = (l: Leak) =>
  l.gosling ? "gosling" : l.matriarch ? "matriarch" : l.boxed ? "boxed" : l.para ? "para" : l.tank ? "tank" : l.general ? "general" : null;

/** The log from a saved night: null if the save has none, or one that doesn't read right. */
export function readLeakLog(v: unknown): LeakLog | null {
  const log = v as LeakLog | null | undefined;
  if (!log || typeof log !== "object" || !Number.isInteger(log.wave) || !Array.isArray(log.leaks)) return null;
  const ok = log.leaks.every((l) => l && typeof l === "object" && typeof l.kind === "string" && Number.isFinite(l.left) && Number.isFinite(l.lost));
  return ok ? log : null;
}
