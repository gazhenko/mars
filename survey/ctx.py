"""Fetch uncalibrated CTX strips via the USGS PDS mirror. Pass one or more PDS product IDs."""

from pathlib import Path
import datetime, json, os, re, sys
import cv2, requests, numpy as np

cache = Path(os.environ.get("MARS_CACHE", "work"))
cache.mkdir(exist_ok=True, parents=True)
ledger = Path("public/survey/ctx.json")
records = json.loads(ledger.read_text()) if ledger.exists() else {}
ode = "https://oderest.rsl.wustl.edu/live2/?query=product&target=mars&ihid=mro&iid=ctx&output=json"
for id in sys.argv[1:]:
    assert re.fullmatch("[A-Z0-9_]+", id)
    meta = cache / (id + ".meta")
    if not meta.exists():
        meta.write_bytes(
            requests.get(ode + "&results=m&productid=" + id, timeout=60).content
        )
    m = json.loads(meta.read_text())
    if "ODEResults" in m:
        m = m["ODEResults"]["Products"]["Product"]
    url = "https://d32ky7zsovnyu5.cloudfront.net/CTX/" + m["LabelURL"].split("/ctx/")[1]
    assert url.endswith("/" + id + ".IMG")
    f = cache / (id + ".IMG")
    if not f.exists():
        with requests.get(url, stream=True, timeout=90) as response:
            response.raise_for_status()
            with f.with_suffix(".part").open("wb") as dst:
                for part in response.iter_content(2**20):
                    dst.write(part)
            f.with_suffix(".part").replace(f)
    with f.open("rb") as src:
        t = src.read(4000).decode("latin1")
    val = lambda k: int(re.search(k + r" = (\d+)", t)[1])
    w = val("RECORD_BYTES")
    h = val("LINES")
    assert (
        val("SAMPLE_BITS") == 8
        and val("LINE_SAMPLES") == w
        and f.stat().st_size == val("FILE_RECORDS") * w
    )
    a = np.memmap(
        f, dtype="uint8", mode="r", offset=w * (val(r"\^IMAGE") - 1), shape=(h, w)
    )
    # Look for long line segments in overlapping strips, with side margins excluded.
    best = []
    for y in range(0, h, 1800):
        tile = a[y : y + 2100, 100:-100]
        if len(tile) < 10:
            continue
        contrast = cv2.createCLAHE(4, (18, 8)).apply(tile)
        edges = cv2.Canny(cv2.GaussianBlur(contrast, (7, 7), 1.6), 35, 80)
        lines = cv2.HoughLinesP(
            edges, 1, np.pi / 180, 60, minLineLength=95, maxLineGap=15
        )
        if lines is None or not lines.size:
            continue
        v = lines.reshape(-1, 4)
        for x1, y1, x2, y2 in v:
            best.append(
                [
                    int(np.hypot(x1 - x2, y1 - y2)),
                    int((x1 + x2) / 2) + 100,
                    int((y1 + y2) / 2) + y,
                ]
            )
    records[id] = dict(
        id=id,
        title=m["Comment"],
        lat=float(m["Center_latitude"]),
        lon=float(m["Center_longitude"]),
        date=m["UTC_start_time"][:10],
        raw=url,
        source=m["ProductURL"],
        shape=[h, w],
        scale=float(m["Map_scale"]),
        lines=sorted(best, reverse=True)[:20],
        scanned=str(datetime.date.today()),
    )
    ledger.write_text(json.dumps(records, indent=1))
    print(id, len(best), sorted(best, reverse=True)[:3])
