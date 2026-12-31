// Wortlisten: words/index.json nennt die Kategorien, words/<id>.txt enthält „Wort = Hilfswort“.

export function parseWords(text) {
  const pairs = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const cut = line.indexOf("=");
    pairs.push({
      word: (cut < 0 ? line : line.slice(0, cut)).trim().normalize("NFC"),
      hint: (cut < 0 ? "" : line.slice(cut + 1)).trim().normalize("NFC"),
      line: i + 1,
    });
  });
  return pairs;
}

async function get(path) {
  const res = await fetch(new URL(`../words/${path}`, import.meta.url));
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res;
}

export async function loadCategories() {
  const index = await (await get("index.json")).json();
  return Promise.all(
    index.map(async ({ id, name }) => ({ id, name, pairs: parseWords(await (await get(`${id}.txt`)).text()) }))
  );
}
