import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import test from "node:test";
const read = async (name) =>
  JSON.parse(await readFile("public/survey/" + name + ".json", "utf8"));
test("the survey and source images are consistent", async () => {
  const ctx = await read("ctx"),
    hi = await read("scans"),
    win = await read("windows");
  const records = { ...ctx, ...hi };
  for (const [id, obs] of Object.entries(records)) {
    assert.equal(id, obs.id);
    assert.ok(obs.shape.every((n) => n > 0));
    assert.ok(obs.raw || obs.browse);
    if (obs.raw) assert.ok(obs.raw.includes(id));
  }
  for (const [key, [id, x, y, w]] of Object.entries(win)) {
    const [h, cols] = records[id].shape;
    assert.ok(x < cols && y < h && w <= cols);
    for (const tag of ["detail", "wide"])
      await access("dist/client/survey/" + key + "-" + tag + ".webp");
  }
});
test("renders the survey with metadata and all leads", async () => {
  const { default: worker } = await import("../dist/server/index.js");
  const response = await worker.fetch(
    new Request("https://example.org/", {
      headers: { host: "example.org", accept: "text/html" },
    }),
    { ASSETS: { fetch: async () => new Response("", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Orbital survey/);
  assert.match(html, /https:\/\/example.org\/og.png/);
  assert.doesNotMatch(html, /codex-preview/);
  for (const key in await read("windows"))
    if (!["wall19", "wall24"].includes(key))
      assert.ok(html.includes(key + "-detail.webp"));
});
