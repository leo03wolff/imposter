// Prüft alle Wortlisten: node tools/check-words.mjs [kategorie …]
import { readFileSync, readdirSync } from "node:fs";
import { parseWords } from "../js/words.js";

const MIN_TOTAL = 3000;
const MIN_PER_CATEGORY = 120;
const MAX_HINT_USES = 12; // „nicht ständig“ dasselbe Hilfswort
const MAX_HINT_USES_PER_CATEGORY = 2;
const MIN_SHARED = 5; // so viele gemeinsame Buchstaben am Stück gelten als Wortbestandteil

const dir = new URL("../words/", import.meta.url);
const only = process.argv.slice(2);
const all = JSON.parse(readFileSync(new URL("index.json", dir), "utf8"));
const index = only.length ? all.filter((c) => only.includes(c.id)) : all;
const problems = [];
const lower = (s) => s.toLocaleLowerCase("de");
const parts = (s) => lower(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

function shared(a, b) {
  let best = "";
  for (let i = 0; i < a.length; i++) {
    for (let j = i + best.length + 1; j <= a.length && b.includes(a.slice(i, j)); j++) best = a.slice(i, j);
  }
  return best;
}
// Umlaute angleichen, damit auch „Bäcker“ und „backen“ auffallen
const flat = (s) => s.replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "ss");

const seen = new Map();
const hints = new Map();
let total = 0;
for (const { id, name } of index) {
  const pairs = parseWords(readFileSync(new URL(`${id}.txt`, dir), "utf8"));
  total += pairs.length;
  console.log(`${String(pairs.length).padStart(4)}  ${name}`);
  if (pairs.length < MIN_PER_CATEGORY) problems.push(`${name}: nur ${pairs.length} Wörter`);
  const own = new Map();
  for (const { word, hint, line } of pairs) {
    own.set(lower(hint), (own.get(lower(hint)) ?? 0) + 1);
    if (own.get(lower(hint)) > MAX_HINT_USES_PER_CATEGORY) problems.push(`${id}.txt:${line} ${word} = ${hint}: in der Kategorie zu oft`);
    const at = `${id}.txt:${line} ${word} = ${hint}`;
    if (!word) problems.push(`${at}: Wort fehlt`);
    if (!/^\p{L}+$/u.test(hint)) problems.push(`${at}: Hilfswort leer oder mehrteilig`);
    if (seen.has(lower(word))) problems.push(`${at}: doppelt, schon in ${seen.get(lower(word))}`);
    seen.set(lower(word), `${id}.txt:${line}`);
    if ([name, ...name.split(" & ")].some((n) => lower(n) === lower(hint))) problems.push(`${at}: ist der Kategoriename`);
    for (const p of parts(word)) {
      const [a, b] = [flat(p), flat(lower(hint))];
      const s = shared(a, b);
      if (s.length >= MIN_SHARED || (s.length >= 3 && (s === b || (s === a && a.length >= 4)))) {
        problems.push(`${at}: gemeinsamer Bestandteil „${s}“`);
      }
    }
    hints.set(lower(hint), [...(hints.get(lower(hint)) ?? []), word]);
  }
}
for (const [hint, words] of hints) {
  if (words.length > MAX_HINT_USES) problems.push(`Hilfswort „${hint}“ ${words.length}-mal: ${words.join(", ")}`);
}
if (!only.length) {
  if (total < MIN_TOTAL) problems.push(`Insgesamt nur ${total} Wörter`);
  const listed = new Set(all.map((c) => `${c.id}.txt`));
  for (const f of readdirSync(dir)) if (f.endsWith(".txt") && !listed.has(f)) problems.push(`${f} fehlt in index.json`);
}
console.log(`${total} Wörter, ${index.length} Kategorien, ${hints.size} verschiedene Hilfswörter`);
problems.forEach((p) => console.log(`✗ ${p}`));
console.log(problems.length ? `${problems.length} Probleme` : "Alles in Ordnung");
process.exitCode = problems.length ? 1 : 0;
