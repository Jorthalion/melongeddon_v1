/**
 * The board's pictures (about 180 files) wait for the title painting, which on a slow phone line came seconds after
 * the menu when they all shared the line. Never for long: until the painting is in or has failed, the title is left,
 * or HOLD_MS is up. Nothing is skipped, only asked for a little later.
 */
export const HOLD_MS = 4000;

let held = false;
export const artHeld = () => held;

/** Hold the board's pictures for `painting`. Returns the release, for when the title goes away. */
export function holdArtFor(painting: Pick<HTMLImageElement, "complete" | "addEventListener">): () => void {
  if (painting.complete) return () => {};
  held = true;
  const release = () => {
    held = false;
    clearTimeout(timer);
  };
  const timer = setTimeout(release, HOLD_MS);
  painting.addEventListener("load", release);
  painting.addEventListener("error", release);
  return release;
}
