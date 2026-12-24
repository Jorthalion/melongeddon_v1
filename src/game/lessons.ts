import { TOWERS, TOWER_GROUPS, buildCost, type Hud, type TowerKind } from "./engine.ts";

/** The cheapest tower lesson 6 takes (Control or Support), and tonight's price. */
export function lessonTower(hud: Pick<Hud, "hero" | "builtKinds" | "lockedTowers" | "bookmark">): { kind: TowerKind; cost: number } {
  const kinds = TOWER_GROUPS.filter((g) => g.id === "control" || g.id === "support").flatMap((g) => g.kinds);
  const costs = kinds.filter((k) => !hud.lockedTowers.includes(k)).map((kind) => ({ kind, cost: Math.max(0, buildCost(hud.hero, 0, kind, hud.builtKinds) - (hud.bookmark === "discount" ? 5 : 0)) }));
  return costs.reduce((a, b) => (b.cost < a.cost ? b : a));
}

/** Lesson 6 when the purse can't cover any tower it takes: what to do about it ("" when it can). */
export function brokeLesson(hud: Pick<Hud, "hero" | "builtKinds" | "lockedTowers" | "bookmark" | "seeds" | "guide">): string {
  if (hud.guide !== "support") return "";
  const need = lessonTower(hud);
  if (hud.seeds >= need.cost) return "";
  return `The cheapest, the ${TOWERS[need.kind].name}, costs ${need.cost} seeds and you have ${hud.seeds}. Tap a cannon you've built and sell it: you get 70% back. Then build it. Or press Skip to end the lessons.`;
}

/** A message without the keys a phone doesn't have: "Control (W)" becomes "Control". */
export const withoutKeys = (text: string) => text.replace(/ \((?:[A-Z]|Space|Esc)\)/g, "");
