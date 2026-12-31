import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8");
const list = (dir) => readdirSync(new URL(dir, root)).filter((f) => !f.startsWith(".")).map((f) => `${dir}${f}`);

test("Der Service Worker kennt alle Dateien der App", () => {
  const source = read("sw.js");
  const files = new Function("self", `${source}; return FILES;`)({ addEventListener() {} });
  for (const f of files) assert.ok(existsSync(new URL(f, root)), `${f} gibt es nicht`);
  const needed = ["index.html", "style.css", "manifest.webmanifest", ...list("js/"), ...list("words/"), ...list("icons/"), ...list("fonts/").filter((f) => f.endsWith(".woff2"))];
  for (const f of needed) assert.ok(files.includes(f), `${f} fehlt in sw.js`);
});

test("Alle Pfade sind relativ, nichts kommt von fremden Servern", () => {
  for (const f of ["index.html", "style.css", "manifest.webmanifest", ...list("js/")]) {
    const text = read(f).replaceAll("http://www.w3.org/2000/svg", "");
    assert.doesNotMatch(text, /https?:\/\//, f);
    assert.doesNotMatch(text, /(?:href|src|start_url|scope|url)["']?\s*[=:(]\s*["']\//, f);
  }
});
