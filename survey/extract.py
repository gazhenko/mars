"""Render the indicated pixel windows from mission data for inspection, preserving geometry."""

import sys, os, json, numpy as np, cv2
from pathlib import Path

src = Path(os.environ.get("MARS_CACHE", "work"))
dir = Path("public/survey")
raw = json.loads((dir / "ctx.json").read_text())
images = {**raw, **json.loads((dir / "scans.json").read_text())}
windows = json.loads((dir / "windows.json").read_text())
for name, (id, x, y, w) in windows.items():
    if len(sys.argv) > 1 and name not in sys.argv[1:]:
        continue
    r = images[id]
    h, cols = r["shape"]
    if id in raw:
        a = np.memmap(
            src / (id + ".IMG"), dtype="uint8", mode="r", offset=cols, shape=(h, cols)
        )
    else:
        a = cv2.imread(str(src / (id + ".jpg")), 0)
    for level, factor in [("detail", 1), ("wide", 2.3)]:
        width = min(int(w * factor), cols - (200 if id in raw else 0))
        height = min(h, int(width * 0.80 if factor == 1 else width * 1.35))
        edge = 100 if id in raw else 0
        x0 = max(edge, min(cols - width - edge, x - width // 2))
        y0 = max(0, min(h - height, y - height // 2))
        tile = a[y0 : y0 + height, x0 : x0 + width]
        if name.startswith("wall"):
            # Subtract a column baseline from the same local strip for each acquisition.
            field = a[max(0, y - 2350) : y + 2350, x0 : x0 + width]
            tile = tile.astype("float32") - np.median(field, axis=0)
            lo, hi = np.percentile(tile, [0.3, 99.7])
        else:
            lo, hi = np.percentile(tile[tile > 0], [0.3, 99.7])
        display = np.clip(
            (tile.astype("float32") - lo) * 234 / (hi - lo) + 10, 0, 255
        ).astype("uint8")
        if width > 1500:
            display = cv2.resize(
                display,
                (1500, round(height * 1500 / width)),
                interpolation=cv2.INTER_AREA,
            )
        cv2.imwrite(
            str(dir / (name + "-" + level + ".webp")),
            display,
            [cv2.IMWRITE_WEBP_QUALITY, 91],
        )
