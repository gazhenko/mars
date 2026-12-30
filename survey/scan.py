"""Run with Python 3.12, numpy, requests and opencv-python-headless. Keeps a ledger, discards unselected raw buffers."""

import csv, re, json, sys, requests, os, random, concurrent.futures, pathlib, datetime, time
import numpy as np, cv2
from pathlib import Path

cv2.setNumThreads(1)
base = "https://hirise-pds.lpl.arizona.edu/PDS/"
cache = Path(os.environ.get("MARS_CACHE", "work"))
cache.mkdir(exist_ok=True, parents=True)
ledger = Path("public/survey/scans.json")
index = cache / "rdr.tab"
if not index.exists() or "--refresh" in sys.argv:
    for root in [base, "https://d32ky7zsovnyu5.cloudfront.net/HiRISE/PDS3/", base]:
        try:
            with requests.get(
                root + "INDEX/RDRCUMINDEX.TAB", stream=True, timeout=120
            ) as r:
                r.raise_for_status()
                with open(cache / "next.tab", "wb") as f:
                    for b in r.iter_content(2**20):
                        f.write(b)
            if (cache / "next.tab").stat().st_size >= max(
                168675271, index.stat().st_size if index.exists() else 0
            ):
                (cache / "next.tab").replace(index)
                break
        except requests.RequestException as e:
            print(e)
    else:
        raise RuntimeError("Catalog refresh incomplete")
rows = {
    r[4]: r
    for r in csv.reader(index.open(encoding="latin1"))
    if len(r) >= 54 and r[5].strip().endswith("_RED") and r[7].strip() == "MARS"
}
print("Indexed", len(rows), flush=True)
prior = json.loads(ledger.read_text()) if ledger.exists() else {}
rng = random.Random(42)
ids = list(rows)
rng.shuffle(ids)


def priority(id):
    t = rows[id][10].lower()
    if "pyramid" in t or id == "ESP_080970_2210":
        return 0
    if "cydonia" in t and re.search("mesa|massif|mound|knob", t):
        return 1
    if re.search(
        "triangular|polygonal crater|rectilinear|straight ridge|rectangular|isolated mesa|isolated mound",
        t,
    ):
        return 2
    if re.search("mesa|mound|ridge|knob|cratered cone", t):
        return 3
    return 4


ids.sort(key=priority)


def fetch(url):
    for attempt in range(5):
        source = (
            url.replace(base, "https://d32ky7zsovnyu5.cloudfront.net/HiRISE/PDS3/")
            if attempt % 2 == 0
            else url
        )
        try:
            res = requests.get(source, timeout=55)
        except requests.RequestException:
            if attempt == 4:
                raise
            continue
        if res.ok:
            break
        time.sleep(0.4 + attempt * 0.4)
    res.raise_for_status()
    return res.content


def raw_image(buf):
    txt = buf[:65000].decode("latin1")
    start = int(re.search(r"\^IMAGE\s*=\s*(\d+) <BYTES>", txt)[1]) - 1
    section = re.search(r"OBJECT\s*=\s*IMAGE\s+(.+?)END_OBJECT\s*=\s*IMAGE", txt, re.S)[
        1
    ]

    def val(key):
        return int(re.search(r"\b" + key + r"\s*=\s*(\d+)", section)[1])

    n, w, b, p, s = map(
        val,
        (
            "LINES",
            "LINE_SAMPLES",
            "SAMPLE_BITS",
            "LINE_PREFIX_BYTES",
            "LINE_SUFFIX_BYTES",
        ),
    )
    assert b == 8
    return np.frombuffer(buf, np.uint8, n * (p + w + s), offset=start).reshape(n, -1)[
        :, p : p + w
    ]


def screen(im):
    # Suppress map borders. Measure prominent straight edges and intersecting pairs in the image.
    h, w = im.shape
    scale = min(1, 900 / w, 9500 / h)
    im = cv2.resize(im, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    mask = cv2.erode((im > 3).astype("uint8"), np.ones((17, 17), np.uint8))
    gray = cv2.createCLAHE(2, (8, max(8, len(im) // 80))).apply(im)
    edges = cv2.Canny(cv2.GaussianBlur(gray, (5, 5), 1.2), 45, 105) * mask
    lines = cv2.HoughLinesP(edges, 1, np.pi / 180, 32, minLineLength=40, maxLineGap=6)
    if lines is None or not lines.size:
        return [0, 0, 0, 0]
    pts = lines.reshape(-1, 4).astype(float)
    v = pts[:, 2:] - pts[:, :2]
    length = np.linalg.norm(v, axis=1)
    take = np.argsort(-length)[:120]
    a = pts[take, :2]
    b = pts[take, 2:]
    l = length[take]
    unit = v[take] / l[:, None]
    angle = np.abs(unit @ unit.T)
    distance = np.minimum.reduce(
        [np.linalg.norm(x[:, None] - y[None], axis=2) for x in (a, b) for y in (a, b)]
    )
    pairs = np.where(
        (distance < 25) & (angle < 0.83), np.minimum(l[:, None], l[None, :]), 0
    )
    i, j = np.unravel_index(pairs.argmax(), pairs.shape)
    center = (a[i] + b[i] + a[j] + b[j]) / 4 / scale
    return [int(l[0]), int(pairs[i, j]), *map(int, center)]


def scan(item):
    ix, id = item
    r = rows[id]
    path = r[1].strip()
    url = base + "EXTRAS/" + path.replace(".JP2", ".browse.jpg")
    raw = base + path.replace("RDR/", "EDR/").replace("_RED.JP2", "_RED5_0.IMG")
    try:
        local = cache / (id + ".jpg")
        data = local.read_bytes() if local.exists() else fetch(url)
        im = cv2.imdecode(np.frombuffer(data, np.uint8), 0)
        score = screen(im)
        (cache / (id + ".jpg")).write_bytes(data)
        result = dict(
            id=id,
            title=r[10].strip(),
            date=r[11][:10],
            lat=float(r[29]),
            lon=float(r[30]),
            browse=url,
            score=score,
            shape=list(im.shape),
            scanned=str(datetime.date.today()),
        )
        if ix < raw_count:
            try:
                buf = fetch(raw)
                arr = raw_image(buf)
                result.update(raw=raw, rawScore=screen(arr), rawShape=list(arr.shape))
            except Exception as err:
                print("raw", id, str(err)[:110], flush=True)
        print(ix, id, r[10].strip(), score, flush=True)
        return result
    except Exception as err:
        print("skip", id, str(err)[:100], flush=True)
    time.sleep(0.2)


count = int(sys.argv[1])
raw_count = int(sys.argv[2])
queue = (
    [id for id in ids if id in prior and "raw" not in prior]
    if "--backfill" in sys.argv
    else [id for id in ids if id not in prior]
)
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    for item in pool.map(scan, enumerate(queue[:count])):
        if item:
            prior[item["id"]] = item
        ledger.write_text(json.dumps(prior, indent=1))
Path("public/survey/index.json").write_text(
    json.dumps(
        dict(
            total=len(rows),
            latest=max(r[11][:10] for r in rows.values()),
            source=base + "INDEX/RDRCUMINDEX.TAB",
        )
    )
)
