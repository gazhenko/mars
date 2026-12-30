"use client";
import { useState, useRef, useEffect } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  CircleDot,
  Download,
  LayoutGrid,
  List,
  Maximize2,
  Search,
  SlidersHorizontal,
  X,
  RotateCw,
  Satellite,
  Telescope,
} from "lucide-react";
import ctx from "../public/survey/ctx.json";
import surveys from "../public/survey/scans.json";
import catalog from "../public/survey/index.json";
import windows from "../public/survey/windows.json";
import { findings } from "./findings";
type RecordData = {
  id: string;
  title: string;
  date: string;
  scanned: string;
  lat: number;
  lon: number;
  shape: number[];
  raw?: string;
  browse?: string;
  source?: string;
  scale?: number;
};
const data: Record<string, RecordData> = { ...ctx, ...surveys };
const all = Object.values(data).sort(
  (a, b) => b.scanned.localeCompare(a.scanned) || b.date.localeCompare(a.date),
);
const raw = all.filter((r) => r.raw).length;
const date = (d: string) =>
  new Date(d + "T12:00:00Z").toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const pos = (r: RecordData) =>
  Math.abs(r.lat).toFixed(3) +
  "°" +
  (r.lat < 0 ? "S" : "N") +
  "  " +
  r.lon.toFixed(3) +
  "°E";
const source = (r: RecordData) =>
  r.source || "https://hirise.lpl.arizona.edu/" + r.id;
const camera = (r: RecordData) => (r.browse ? "HiRISE" : "CTX");
const tabs = ["Findings", "Scan log", "Method"];
const serial = (i: number) => "MW–" + String(i + 1).padStart(3, "0");
const types = ["All shapes", "Mounds", "Mesas", "Ridges", "Craters"];
function LinkOut({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children} <ArrowUpRight size={15} />
    </a>
  );
}
export default function Page() {
  const [tab, setTab] = useState(0),
    [shape, filter] = useState(types[0]),
    [list, setList] = useState(false),
    [selected, select] = useState(0),
    [wide, setWide] = useState(false),
    [year, setYear] = useState("2008"),
    [flip, setFlip] = useState(false),
    [angle, rotate] = useState(0),
    [q, search] = useState(""),
    [limit, more] = useState(20);
  const dlg = useRef<HTMLDialogElement>(null);
  const visible = findings
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => shape === types[0] || f[3] === shape);
  const [key, title, region, , status, note, next] = findings[selected];
  const view =
    key !== "wall" || year === "2008"
      ? key
      : year === "2019"
        ? "wall19"
        : "wall24";
  const [id, x, y, width] = windows[view],
    r = data[id];
  const results = all.filter((row) =>
    (row.id + " " + row.title + " " + camera(row) + " " + row.scanned)
      .toLowerCase()
      .includes(q.toLowerCase().trim()),
  );
  function open(i: number) {
    select(i);
    setYear("2008");
    setFlip(false);
    dlg.current?.scrollTo(0, 0);
    setWide(false);
    rotate(0);
    dlg.current?.showModal();
  }
  function step(n: number) {
    open(
      visible[
        (visible.findIndex((a) => a.i === selected) + n + visible.length) %
          visible.length
      ].i,
    );
  }
  useEffect(() => {
    const sync = () => {
      const t = tabs.findIndex(
        (label) =>
          label.toLowerCase().replace(" ", "-") === location.hash.slice(1),
      );
      setTab(Math.max(0, t));
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return (
    <>
      <header>
        <div className="wrap nav">
          <a className="brand" href="#findings">
            <span className="planet" />
            Mars Watch
          </a>
          <nav>
            {tabs.map((label, i) => (
              <a
                key={label}
                aria-current={tab === i ? "page" : undefined}
                href={"#" + label.toLowerCase().replace(" ", "-")}
              >
                {label}
              </a>
            ))}
          </nav>
          <span className="updated">
            <i />
            Updated {date(all[0].scanned)}
          </span>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="sky" aria-hidden>
            <div
              className="mars"
              style={{ backgroundImage: "url('./mars.jpg')" }}
            />
            <div className="orbit" />
            <div className="orbit second" />
            <span className="mark">+</span>
            <span className="mark right">+</span>
          </div>
          <div className="wrap intro">
            <div className="eyebrow">
              <Satellite size={16} /> Mars Reconnaissance Orbiter
            </div>
            <h1>Orbital survey</h1>
            <p>Tracking unusual shapes in public images of Mars.</p>
            <div className="metrics">
              {[
                [all.length, "Observations scanned"],
                [raw, "Raw files screened"],
                [findings.length, "Findings logged"],
              ].map(([value, label]) => (
                <div key={label}>
                  <strong>{value}</strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="wrap content">
          {tab === 0 ? (
            <>
              <div className="toolbar">
                <h2>
                  Findings <small>{visible.length}</small>
                </h2>
                <div className="tools">
                  <label className="filter">
                    <SlidersHorizontal size={15} />
                    <select
                      value={shape}
                      aria-label="Filter by shape"
                      onChange={(e) => filter(e.target.value)}
                    >
                      {types.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                    <ChevronDown size={15} />
                  </label>
                  <div className="toggles">
                    <button
                      aria-label="Grid view"
                      aria-pressed={!list}
                      onClick={() => setList(false)}
                    >
                      <LayoutGrid />
                    </button>
                    <button
                      aria-label="List view"
                      aria-pressed={list}
                      onClick={() => setList(true)}
                    >
                      <List />
                    </button>
                  </div>
                </div>
              </div>
              <div className={list ? "cards compact" : "cards"}>
                {visible.map(({ f: [slug, name, place, , state, desc], i }) => {
                  const obs = data[windows[slug][0]];
                  return (
                    <button key={slug} className="card" onClick={() => open(i)}>
                      <div className="photo">
                        <img
                          src={"./survey/" + slug + "-detail.webp"}
                          alt={desc}
                          loading={i < 3 ? "eager" : "lazy"}
                        />
                        <span className="ref">{serial(i)}</span>
                        <Maximize2 className="expand" size={18} />
                      </div>
                      <div className="caption">
                        <div className="place">
                          {place}
                          <span> / </span>
                          {camera(obs)}
                        </div>
                        <h3>{name}</h3>
                        <div className={"state " + state}>
                          <i />
                          {state}
                        </div>
                      </div>
                      <ArrowUpRight className="go" size={20} />
                    </button>
                  );
                })}
              </div>
              <p className="disclaimer">
                <CircleDot size={16} /> These are visual leads. None establishes
                artificial construction or extraterrestrial life.
              </p>
            </>
          ) : tab === 1 ? (
            <>
              <div className="toolbar">
                <h2>Scan log</h2>
                <a className="download" href="./survey/scans.json" download>
                  <Download size={15} /> HiRISE data
                </a>
              </div>
              <div className="summary">
                <h3>Coverage as of {date(all[0].scanned)}</h3>
                <p>
                  Screened {Object.keys(surveys).length} of{" "}
                  {catalog.total.toLocaleString("en-US")} indexed HiRISE Mars
                  observations using red-filter previews. For{" "}
                  {raw - Object.keys(ctx).length} of these, the scan also
                  covered one raw detector channel. It also screened{" "}
                  {Object.keys(ctx).length} full CTX raw frames. Each
                  observation counts once.
                </p>
                <p>
                  Other cameras and missions remain outside this sample. The
                  latest capture in the HiRISE index is {date(catalog.latest)}.
                </p>
                <a href="./survey/ctx.json" download>
                  Download CTX data <Download size={14} />
                </a>
              </div>
              <div className="logtools">
                <label className="search">
                  <Search size={17} />
                  <input
                    aria-label="Search observations"
                    placeholder="Search camera, target or image ID"
                    value={q}
                    onChange={(e) => {
                      search(e.target.value);
                      more(20);
                    }}
                  />
                </label>
                <span>{results.length} observations</span>
              </div>
              {results.slice(0, limit).map((row) => (
                <div className="row" key={row.id}>
                  <div>
                    <div className="place">
                      {camera(row)} · {row.id}
                    </div>
                    <h4>{row.title}</h4>
                  </div>
                  <div>
                    <small>Captured</small>
                    {date(row.date)}
                  </div>
                  <div>
                    <small>Screened</small>
                    {date(row.scanned)}
                  </div>
                  <div className="links">
                    <LinkOut href={source(row)}>Record</LinkOut>
                    {row.browse && <LinkOut href={row.browse}>Preview</LinkOut>}
                    {row.raw && (
                      <LinkOut href={row.raw}>
                        {row.browse ? "Raw channel" : "Raw frame"}
                      </LinkOut>
                    )}
                  </div>
                </div>
              ))}
              {results.length === 0 && (
                <p>No matching observations. Try a shorter name or ID.</p>
              )}
              {results.length > limit && (
                <button className="more" onClick={() => more(limit + 25)}>
                  Show more <ChevronDown size={16} />
                </button>
              )}
            </>
          ) : (
            <article>
              <div className="toolbar">
                <h2>Survey method</h2>
                <BookOpen />
              </div>
              <p>
                We look for straight ridges, angular mounds and unusual shapes
                near craters. This is an exploratory search. No reviewed feature
                provides evidence of non-human construction.
              </p>
              <h3>What gets screened</h3>
              <p>
                The first pass favors archive descriptions mentioning geometric
                shapes, Cydonia, ridges and mounds. A computer vision scan finds
                long edges and nearby angled pairs in HiRISE previews. It also
                checks individual raw channels for some observations. CTX frames
                are scanned in overlapping strips for long lines. The selection
                is deliberately biased toward interesting terrain.
              </p>
              <h3>What the labels mean</h3>
              <p>
                <b>Reference</b> marks a probable match to the starting clip.{" "}
                <b>Follow-up</b> marks a shape worth checking from another
                angle. <b>Cataloged</b> means the mission description already
                identifies this type of landform. These labels describe the
                review stage, not the likelihood of an artificial origin.
              </p>
              <h3>How to inspect a finding</h3>
              <p>
                Switch to the wider view. Trace edges beyond the crop, compare
                shadow directions with nearby craters and look for repeated
                patterns. Rotating a frame can change whether relief looks
                raised or recessed. A separate acquisition with different
                lighting or stereo topography is stronger evidence.
              </p>
              <p>
                CTX crops come from uncalibrated image records in detector
                order. HiRISE crops use map-projected red-filter browse
                products. Both use a linear contrast stretch and resizing for
                display. Frame coordinates mark the image center. Crop positions
                use zero-based pixels from the top left. Neither provides a
                surveyed location of the feature.
              </p>
              <h3>Sources and credits</h3>
              <p>
                CTX imagery © NASA/JPL-Caltech/MSSS. HiRISE imagery ©
                NASA/JPL-Caltech/University of Arizona. The header uses a
                color-styled Viking mosaic. Survey counts reflect completed
                batches only. A raw channel covers a fraction of a HiRISE
                observation.
              </p>
              <div className="refs">
                <LinkOut href="https://ode.rsl.wustl.edu/mars/">
                  Mars Orbital Data Explorer
                </LinkOut>
                <LinkOut href="https://astrogeology.usgs.gov/docs/concepts/missions/mro/ctx-data/">
                  USGS CTX archive guide
                </LinkOut>
                <LinkOut href={catalog.source}>
                  HiRISE observation index
                </LinkOut>
                <LinkOut href="https://hirise.lpl.arizona.edu/faq/">
                  HiRISE processing guide
                </LinkOut>
                <LinkOut href="https://science.nasa.gov/photojournal/global-color-views-of-mars/">
                  Viking globe
                </LinkOut>
                <LinkOut href="https://megalithicmars.com/2026/01/22/mro-2nd-crater-pyramid-found-on-mars/">
                  Independent lead for two CTX IDs
                </LinkOut>
              </div>
            </article>
          )}
        </section>
      </main>
      <footer className="wrap">
        Mars Watch{" "}
        <span>
          Independent survey · NASA / JPL-Caltech / MSSS / University of Arizona
        </span>
      </footer>
      <dialog
        ref={dlg}
        aria-label={title}
        onClick={(e) => {
          if (e.target === dlg.current) dlg.current.close();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        <div className="modal">
          <div className="bar">
            <span>
              {serial(selected)} / {camera(r)}
            </span>
            <div>
              <button onClick={() => step(-1)} aria-label="Previous finding">
                <ArrowLeft />
              </button>
              <button onClick={() => step(1)} aria-label="Next finding">
                <ArrowRight />
              </button>
              <button onClick={() => dlg.current?.close()} aria-label="Close">
                <X />
              </button>
            </div>
          </div>
          <div className="inspect">
            <div className="viewer">
              {key === "wall" && (
                <div className="controls years">
                  {["2008", "2019", "2024"].map((t) => (
                    <button
                      key={t}
                      aria-pressed={year === t}
                      onClick={() => setYear(t)}
                    >
                      {t}
                    </button>
                  ))}
                  <button aria-pressed={flip} onClick={() => setFlip(!flip)}>
                    Flip vertically
                  </button>
                </div>
              )}
              <div className="picture">
                <img
                  alt={note}
                  style={{
                    transform:
                      "rotate(" +
                      angle +
                      "deg) scaleY(" +
                      (flip ? -1 : 1) +
                      ")",
                  }}
                  src={
                    "./survey/" + view + (wide ? "-wide" : "-detail") + ".webp"
                  }
                />
              </div>
              <div className="controls">
                <button aria-pressed={!wide} onClick={() => setWide(false)}>
                  Detail
                </button>
                <button aria-pressed={wide} onClick={() => setWide(true)}>
                  Wider view
                </button>
                <button
                  aria-label="Rotate 180 degrees"
                  title="Rotate 180°"
                  onClick={() => rotate((angle + 180) % 360)}
                >
                  <RotateCw size={16} />
                  180°
                </button>
                <a
                  aria-label="Open full image"
                  href={
                    "./survey/" + view + (wide ? "-wide" : "-detail") + ".webp"
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  <Maximize2 size={16} />
                </a>
              </div>
            </div>
            <div className="notes">
              <div className={"state " + status}>
                <i />
                {status}
              </div>
              <h2>{title}</h2>
              <div className="place">{region}</div>
              <p>{note}</p>
              {key === "wall" && (
                <p className="detailNote">
                  For the clip’s orientation, select 2024 and flip vertically.
                  The three crops use column medians to reduce sensor shading.
                  They are centered by eye and have no map correction.
                </p>
              )}
              <h4>
                <Telescope size={16} /> What to check
              </h4>
              <p>{next}</p>
              <dl>
                {[
                  ["Image ID", id],
                  ["Captured", date(r.date)],
                  ["Frame center", pos(r)],
                  ["Detail center", x + ", " + y + " px"],
                  [
                    "Detail width",
                    width +
                      " px" +
                      (r.scale
                        ? " · ~" +
                          ((r.scale * Number(width)) / 1000).toFixed(1) +
                          " km"
                        : ""),
                  ],
                  ["Source", r.scale ? "Raw CTX frame" : "HiRISE preview"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="refs">
                <LinkOut href={source(r)}>Mission record</LinkOut>
                <LinkOut href={r.browse || r.raw!}>
                  {r.browse ? "Full preview" : "Raw IMG (large)"}
                </LinkOut>
                {key === "summit" && (
                  <LinkOut href="https://hirise.lpl.arizona.edu/hipod/ESP_077288_1890">
                    Team notes
                  </LinkOut>
                )}
              </div>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
