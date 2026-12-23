import { useLayoutEffect, useRef } from "react";

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** How far to move a box so it lies inside a `w` × `h` screen with `margin` to spare. Too big to fit: its top left corner wins. */
export function nudgeIntoView(box: Box, w: number, h: number, margin = 8) {
  const along = (from: number, to: number, size: number) => {
    const back = Math.min(0, size - margin - to);
    return from + back < margin ? margin - from : back;
  };
  return { x: along(box.left, box.right, w), y: along(box.top, box.bottom, h) };
}

/** For a tooltip: once it's laid out and its real size is known, it moves just enough to be whole on the screen. */
export function useOnScreen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.translate = "none";
    const { x, y } = nudgeIntoView(el.getBoundingClientRect(), window.innerWidth, window.innerHeight);
    if (x || y) el.style.translate = `${x}px ${y}px`;
  });
  return ref;
}
