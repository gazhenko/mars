import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const url = new URL(process.env.PAGES_URL || "https://gazhenko.dev/mars/");
const html = await readFile("out/index.html", "utf8");

test("Pages loads all local assets inside the project path", async () => {
  assert.match(html, /Mars Watch/);
  assert.ok(html.includes(new URL("og.png", url).href));
  assert.ok(html.includes("./mars.jpg"));
  for (const [, path] of html.matchAll(/(?:href|src)="([^"#]+)"/g)) {
    const target = new URL(path, url);
    if (target.origin !== url.origin) continue;
    assert.ok(target.pathname.startsWith(url.pathname), path);
    await access("out/" + target.pathname.slice(url.pathname.length));
  }
});

test("Pages includes both views of every crop and both scan logs", async () => {
  for (const name of ["ctx", "scans", "windows", "index", "findings"]) {
    const file = "survey/" + name + ".json";
    assert.equal(
      await readFile("out/" + file, "utf8"),
      await readFile("public/" + file, "utf8"),
    );
  }
  const windows = JSON.parse(await readFile("out/survey/windows.json", "utf8"));
  const findings = JSON.parse(
    await readFile("out/survey/findings.json", "utf8"),
  );
  for (const [slug] of findings) {
    assert.ok(
      windows[slug] && html.includes("./survey/" + slug + "-detail.webp"),
      slug,
    );
  }
  for (const key in windows) {
    for (const mode of ["detail", "wide"]) {
      await access("out/survey/" + key + "-" + mode + ".webp");
    }
  }
});
