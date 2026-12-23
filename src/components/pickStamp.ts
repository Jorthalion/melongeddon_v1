import { tone } from "@/game/audio";

/** How long the stamped card stays before it's gone (brass.css: the fade ends then). */
const STAY = 850;

/**
 * Taking a card on the upgrade picker. The game moves on at once, as it always did; what's left behind is a picture
 * of the picker, with CHECKED OUT stamped on the card that was taken. It can't be clicked, focused or read out, so
 * nobody has to wait for it. `take` does the picking: a card the game refuses gets no stamp.
 */
export function stampPick(index: number, take: () => void) {
  const box = document.querySelector<HTMLElement>(".b-shelf");
  const look = box?.closest<HTMLElement>("[data-look]");
  const at = box?.getBoundingClientRect();
  const picture = box?.cloneNode(true) as HTMLElement | undefined;
  const cards = () => [...document.querySelectorAll(".b-shelf [data-pick]")].map((c) => c.getAttribute("data-card")).join();
  const before = cards();
  take();
  if (!box || !look || !at || !picture) return;
  // The phase and the cards only reach the page on its next render.
  requestAnimationFrame(() => {
    if (cards() === before) return;
    const card = picture.querySelector(`[data-pick="${index}"]`);
    if (!card) return;
    card.setAttribute("data-taken", "");
    const stamp = document.createElement("span");
    stamp.className = "b-stamp";
    stamp.textContent = "CHECKED OUT";
    card.append(stamp);
    picture.removeAttribute("role");
    for (const el of [picture, ...picture.querySelectorAll("*")]) for (const a of ["id", "data-pick", "aria-labelledby", "data-autofocus"]) el.removeAttribute(a);
    Object.assign(picture.style, { width: `${at.width}px`, height: `${at.height}px`, maxWidth: "none", maxHeight: "none" });
    const ghost = document.createElement("div");
    ghost.className = "b-ghost";
    ghost.inert = true;
    ghost.setAttribute("aria-hidden", "true");
    for (const a of ["data-look", "data-low", "data-still"]) if (look.hasAttribute(a)) ghost.setAttribute(a, look.getAttribute(a)!);
    Object.assign(ghost.style, { left: `${at.x}px`, top: `${at.y}px`, width: `${at.width}px`, height: `${at.height}px` });
    ghost.append(picture);
    document.querySelector(".b-ghost")?.remove();
    document.body.append(ghost);
    picture.scrollTop = box.scrollTop;
    tone(95, 0.07, "square", 0.03);
    window.setTimeout(() => ghost.remove(), STAY);
  });
}
