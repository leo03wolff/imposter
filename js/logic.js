// Spiellogik ohne Browser-Abhängigkeiten. Alles hier ist mit `node --test` testbar.

export const MIN_PLAYERS = 3;
export const MAX_NAME = 24;

// Gleichverteilte Ganzzahl in [0, n). Werte aus dem unvollständigen letzten Block
// werden verworfen, sonst wären kleine Zahlen minimal wahrscheinlicher.
export function randomInt(n) {
  const limit = Math.floor(2 ** 32 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
}

// --- Spieler ---------------------------------------------------------------

export const cleanName = (raw) => String(raw).normalize("NFC").replace(/\s+/g, " ").trim();

export function addPlayer(players, raw) {
  const name = cleanName(raw);
  if (!name) return { players, error: "Gib einen Namen ein." };
  if (name.length > MAX_NAME) return { players, error: `Höchstens ${MAX_NAME} Zeichen.` };
  const key = name.toLocaleLowerCase("de");
  if (players.some((p) => p.name.toLocaleLowerCase("de") === key)) {
    return { players, error: `${name} ist schon dabei.` };
  }
  return { players: [...players, { name, active: true }], error: null };
}

export const maxImposters = (playerCount) => Math.max(1, Math.floor((playerCount - 1) / 2));

export const clampImposters = (wanted, playerCount) =>
  Math.min(Math.max(1, Math.floor(wanted) || 1), maxImposters(playerCount));

// Was fehlt noch zum Start? null, wenn alles passt.
export function startProblem(activeCount, categoryCount) {
  const missing = MIN_PLAYERS - activeCount;
  if (missing > 0) return missing === 1 ? "Es fehlt noch 1 Mitspieler." : `Es fehlen noch ${missing} Mitspieler.`;
  if (categoryCount < 1) return "Wähle mindestens eine Kategorie.";
  return null;
}

// --- Auslosen --------------------------------------------------------------

export function pickImposters(playerCount, count, rnd = randomInt) {
  const idx = Array.from({ length: playerCount }, (_, i) => i);
  for (let i = 0; i < count; i++) {
    const j = i + rnd(playerCount - i);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, count).sort((a, b) => a - b);
}

export const wordKey = (word) => word.normalize("NFC").toLocaleLowerCase("de");

export const emptyHistory = () => ({ played: [], last: null });

// pool: [{ word, hint }]. history.played: Schlüssel, das älteste zuerst.
// Ist jedes Wort des Vorrats gespielt, wird die ältere Hälfte wieder frei. So kommen
// lange zurückliegende Wörter zuerst, aber nicht jedes Mal in derselben Reihenfolge.
export function pickWord(pool, history, rnd = randomInt) {
  let played = history.played;
  const free = () => {
    const used = new Set(played);
    return pool.filter((p) => !used.has(wordKey(p.word)));
  };
  let candidates = free();
  if (candidates.length === 0) {
    const inPool = new Set(pool.map((p) => wordKey(p.word)));
    const old = played.filter((k) => inPool.has(k));
    const release = new Set(old.slice(0, Math.max(1, Math.floor(old.length / 2))));
    played = played.filter((k) => !release.has(k));
    candidates = free();
  }
  // Greift auch direkt nach dem Zurücksetzen des Verlaufs.
  if (candidates.length > 1) candidates = candidates.filter((p) => wordKey(p.word) !== history.last);
  const pick = candidates[rnd(candidates.length)];
  const key = wordKey(pick.word);
  return { pick, history: { played: [...played.filter((k) => k !== key), key], last: key } };
}

// --- Runde -----------------------------------------------------------------
// Phasen: reveal (Wort ansehen) → play → unmask (wer war es?) → word (Wort zeigen)

export const PHASES = ["reveal", "play", "unmask", "word"];

// Wer zuletzt angefangen hat, setzt einmal aus. Alle anderen haben dieselbe Chance.
export function pickStarter(names, lastStarter, rnd = randomInt) {
  const all = names.map((_, i) => i);
  const others = all.filter((i) => names[i] !== lastStarter);
  const from = others.length ? others : all;
  return from[rnd(from.length)];
}

export function createRound({ names, imposterCount, pool, history, lastStarter = null }, rnd = randomInt) {
  const { pick, history: nextHistory } = pickWord(pool, history, rnd);
  const round = {
    phase: "reveal",
    names: [...names],
    imposters: pickImposters(names.length, clampImposters(imposterCount, names.length), rnd),
    word: pick.word,
    hint: pick.hint,
    starter: pickStarter(names, lastStarter, rnd),
    current: 0,
  };
  return { round, history: nextHistory };
}

export const isImposter = (round, i) => round.imposters.includes(i);

export const secretFor = (round, i) =>
  isImposter(round, i)
    ? { label: "Du bist Imposter", word: round.hint, note: "Das ist dein Hilfswort." }
    : { label: "Dein Wort", word: round.word, note: "Verrate es nicht." };

export function advance(round) {
  if (round.phase === "reveal" && round.current < round.names.length - 1) {
    return { ...round, current: round.current + 1 };
  }
  const next = PHASES[PHASES.indexOf(round.phase) + 1];
  return next ? { ...round, phase: next } : round;
}

// Gespeicherte Runde prüfen. Beschädigte Daten ergeben null statt eines Absturzes.
export function restoreRound(saved) {
  if (!saved || typeof saved !== "object") return null;
  const { phase, names, imposters, word, hint, starter, current } = saved;
  const index = (i) => Number.isInteger(i) && i >= 0 && i < names.length;
  const text = (t) => typeof t === "string" && t.length > 0;
  if (!PHASES.includes(phase)) return null;
  if (!Array.isArray(names) || names.length < MIN_PLAYERS || !names.every(text)) return null;
  if (!Array.isArray(imposters) || imposters.length < 1 || !imposters.every(index)) return null;
  if (!text(word) || !text(hint) || !index(starter) || !index(current)) return null;
  return { phase, names, imposters, word, hint, starter, current };
}
