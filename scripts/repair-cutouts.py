"""
Puts back the dark paint that five pictures lost when their black background was removed.

    python scripts/repair-cutouts.py            # all of them, from docs/art/originals-2026-12-24
    python scripts/repair-cutouts.py still      # just this one (and its animation strips)

They were painted on black. Taking the black away also took the paintings' own shading: anything darker than about
14 levels of 255 went clear, and the shades just above it went half clear, so the floor showed through the wood and
glass. Laid over black they are whole again, which is all this does, inside the picture's outline only: a half-clear
pixel keeps its paint and becomes solid, and a clear one takes the dark of its neighbours, never lighter than LOST.
Nothing is redrawn. Pixels within EDGE of the outside, and the openings listed in OPEN, are left as they are.
Saved lossless, so every other pixel is the same as in the original. Needs Pillow, numpy, scipy and OpenCV.
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPRITES = os.path.join(ROOT, "public", "sprites")
ORIGINALS = os.path.join(ROOT, "docs", "art", "originals-2026-12-24")

LOST = 14
"""The brightest a fully lost pixel can have been: brighter paint than this survived, at least half clear."""
EDGE = 1.5
CLOSE = 3
"""Cracks up to twice this wide that run out to the edge count as inside, but for their last few pixels."""

OPEN = {
    # Real gaps, left alone (x0, y0, x1, y1): between the left ring and its rope, and behind the clasp. The rest of
    # both rings has scraps of the base's wood and fittings showing through it, so that was painted.
    "still": [(11, 357, 22, 376), (235, 84, 251, 136)],
}
STRIPS = {"still": [("anim/still", 22, [1.0] * 22), ("anim/build-still", 7, [0.3, 0.65, 0.95, 1, 1, 1, 1])]}
FULL = np.ones((3, 3), bool)


def disk(r):
    n = int(np.ceil(r))
    y, x = np.mgrid[-n:n + 1, -n:n + 1]
    return x * x + y * y <= r * r + 0.5


def inside(alpha, close=CLOSE, edge=EDGE):
    """The picture's own area: its outline with the cracks bridged, less a thin rim along the outside."""
    pad = 8
    solid = np.pad(alpha >= 128, pad)
    whole = nd.binary_fill_holes(nd.binary_closing(solid, disk(close)))
    # Let the outside back in through the mouths of notches, as far as bridging reached: the outline stays put.
    clear = ~solid
    outside = nd.binary_dilation(~whole, disk(1), iterations=close, mask=clear) | ~whole
    deep = nd.distance_transform_edt(~outside) > edge
    return (whole & deep)[pad:-pad, pad:-pad]


def restore(rgba, area, full=255.0):
    """Raise the alpha to `full` inside `area`, keeping each pixel's paint as it looks over black."""
    a = rgba[..., 3].astype(float)
    todo = area & (a < 0.97 * full)
    paint = rgba[..., :3].astype(float) * (a / full)[..., None]
    lost = todo & (a < 20)
    near = cv2.inpaint(np.clip(paint, 0, 255).round().astype("uint8"), lost.astype("uint8"), 3, cv2.INPAINT_TELEA).astype(float)
    top = near.max(axis=2, keepdims=True)
    near *= np.minimum(1, LOST / np.maximum(top, 1))
    paint[lost] = np.maximum(near, np.minimum(paint, LOST))[lost]
    out = rgba.copy()
    out[..., :3][todo] = np.clip(paint, 0, 255).round().astype("uint8")[todo]
    out[..., 3][todo] = round(full)
    return out, todo


def load(name):
    return np.array(Image.open(os.path.join(ORIGINALS, name + ".webp")).convert("RGBA"))


def save(name, rgba):
    Image.fromarray(rgba).save(os.path.join(SPRITES, name + ".webp"), lossless=True, quality=100, method=6)


def box(mask):
    ys, xs = np.nonzero(mask)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def repair_strip(name, frames, opacity, sprite, area):
    """The same repair on each frame, using the painting's own area bent to fit that frame."""
    strip = load(name)
    out = strip.copy()
    done = np.zeros(strip.shape[:2], bool)
    w = strip.shape[1] // frames
    src = (sprite[..., 3] >= 128).astype("float32")
    for i in range(frames):
        f = strip[:, i * w:(i + 1) * w]
        full = 255 * opacity[i]
        a = f[..., 3] / full
        x0, y0, x1, y1 = box(a >= 0.5)
        sx0, sy0, sx1, sy1 = box(src > 0)
        # Fit scale, shift and lean so that the painting's outline lands on the frame's.
        best = None
        for lean in np.linspace(-0.06, 0.06, 13):
            for dx in (-0.5, 0, 0.5):
                ky = (y1 - y0) / (sy1 - sy0)
                kx = (x1 - x0 - abs(lean) * (y1 - y0) * 0.4) / (sx1 - sx0)
                mid = (x0 + x1) / 2 + dx
                m = np.float32([[kx, -lean * ky, mid - kx * (sx0 + sx1) / 2 + lean * ky * (sy0 + sy1) / 2], [0, ky, y0 - ky * sy0]])
                got = cv2.warpAffine(cv2.GaussianBlur(src, (0, 0), 0.4 / max(ky, 0.05)), m, (w, strip.shape[0]))
                err = np.abs(got - np.clip(a, 0, 1)).mean()
                if best is None or err < best[0]:
                    best = (err, m, ky)
        _, m, ky = best
        fit = cv2.warpAffine(cv2.GaussianBlur(area.astype("float32"), (0, 0), 0.4 / max(ky, 0.05)), m, (w, strip.shape[0]))
        fixed, todo = restore(f, (fit > 0.9) & inside(np.clip(a * 255, 0, 255), 2, 1), full)
        out[:, i * w:(i + 1) * w] = fixed
        done[:, i * w:(i + 1) * w] = todo
    return strip, out, done


def repair(name):
    old = load(name)
    area = inside(old[..., 3])
    for x0, y0, x1, y1 in OPEN.get(name, []):
        area[y0:y1, x0:x1] = False
    new, todo = restore(old, area)
    yield name, old, new, todo
    for strip, frames, opacity in STRIPS.get(name, []):
        yield (strip, *repair_strip(strip, frames, opacity, old, area))


if __name__ == "__main__":
    for name in sys.argv[1:] or ["still", "prop-stacks", "fire-barrel", "freeze-barrel", "tile-shelf"]:
        for file, old, new, todo in repair(name):
            save(file, new)
            back = np.array(Image.open(os.path.join(SPRITES, file + ".webp")).convert("RGBA"))
            changed = (old.astype(int) != back.astype(int)).any(axis=2) & ((old[..., 3] > 0) | (back[..., 3] > 0))
            print(f"{file}: {int(todo.sum())} pixels restored, {int((changed & ~todo).sum())} changed elsewhere, {old.shape[1]}x{old.shape[0]}")
