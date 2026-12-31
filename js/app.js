import * as L from "./logic.js";
import { load, save } from "./store.js";
import { loadCategories } from "./words.js";
import { createCard } from "./card.js";
import { fit } from "./fit.js";

const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString("de-DE");

let categories = [];
let players = load("players", []);
let settings = { imposters: 1, off: [], ...load("settings", {}) }; // off: abgewählte Kategorien, neue sind so automatisch an
let history = { ...L.emptyHistory(), ...load("history", {}) };
let round = L.restoreRound(load("round", null));
let lastStarter = load("starter", null); // Name, gilt erst, wenn „Es beginnt“ zu sehen war
let seen = false; // hat die aktuelle Person ihr Wort schon aufgedeckt?

const activeNames = () => players.filter((p) => p.active).map((p) => p.name);
const activeCategories = () => categories.filter((c) => !settings.off.includes(c.id));
const saveSettings = () => save("settings", settings);

// --- Bildschirme -----------------------------------------------------------

let shownAt = 0;
function show(id) {
  for (const el of document.querySelectorAll(".screen")) el.hidden = el.id !== id;
  shownAt = performance.now();
  $(id).querySelector("h1").focus({ preventScroll: true });
}

// Ein Doppeltipp soll nicht gleich den Button des nächsten Bildschirms auslösen.
const tap = (id, fn) => $(id).addEventListener("click", () => { if (performance.now() - shownAt > 350) fn(); });

function ask(text, yes) {
  $("confirm-text").textContent = text;
  $("confirm-yes").textContent = yes;
  const dialog = $("confirm");
  dialog.returnValue = "no";
  dialog.showModal();
  return new Promise((done) => dialog.addEventListener("close", () => done(dialog.returnValue === "yes"), { once: true }));
}

const icon = (name) => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
};

function toggleButton(text, on, onClick) {
  const b = document.createElement("button");
  b.className = "toggle";
  b.setAttribute("aria-pressed", on);
  const span = document.createElement("span");
  span.textContent = text;
  b.append(icon("check"), span);
  b.addEventListener("click", onClick);
  return b;
}

// --- Start -----------------------------------------------------------------

function setPlayers(next) {
  players = next;
  save("players", players);
  settings.imposters = L.clampImposters(settings.imposters, activeNames().length);
  saveSettings();
  renderSetup();
}

function renderSetup() {
  const count = activeNames().length;
  $("player-count").textContent = players.length ? `${count} dabei` : "";
  $("players").replaceChildren(...players.map((p, i) => {
    const li = document.createElement("li");
    const remove = document.createElement("button");
    remove.className = "icon";
    remove.setAttribute("aria-label", `${p.name} entfernen`);
    remove.append(icon("close"));
    remove.addEventListener("click", () => setPlayers(players.filter((q) => q !== p)));
    li.append(toggleButton(p.name, p.active, () => {
      setPlayers(players.map((q) => (q === p ? { ...q, active: !q.active } : q)));
      $("players").children[i].firstChild.focus({ preventScroll: true });
    }), remove);
    return li;
  }));

  const max = L.maxImposters(count);
  $("imposter-count").textContent = settings.imposters;
  $("imposter-max").textContent = count < L.MIN_PLAYERS ? "" : `Höchstens ${max} bei ${count} Spielern`;
  $("fewer").disabled = settings.imposters <= 1;
  $("more").disabled = settings.imposters >= max;

  const active = activeCategories();
  $("category-summary").textContent =
    active.length === categories.length ? `Alle ${categories.length}`
    : active.length === 0 ? "Keine ausgewählt"
    : active.length <= 2 ? active.map((c) => c.name).join(", ")
    : `${active.length} von ${categories.length}`;

  const problem = L.startProblem(count, active.length);
  $("start-problem").textContent = problem ?? "";
  $("start").disabled = problem !== null;
}

function addName() {
  const result = L.addPlayer(players, $("add-name").value);
  $("add-error").textContent = result.error ?? "";
  if (result.error) return false;
  $("add-name").value = "";
  setPlayers(result.players);
  return true;
}
$("add-form").addEventListener("submit", (e) => { e.preventDefault(); addName(); $("add-name").focus(); });
$("add-name").addEventListener("input", () => { $("add-error").textContent = ""; });

function changeImposters(by) {
  settings.imposters = L.clampImposters(settings.imposters + by, activeNames().length);
  saveSettings();
  renderSetup();
}
$("fewer").addEventListener("click", () => changeImposters(-1));
$("more").addEventListener("click", () => changeImposters(1));

tap("start", () => {
  if (L.cleanName($("add-name").value) && !addName()) return; // noch nicht bestätigter Name
  startRound(activeNames());
});
tap("open-rules", () => show("rules"));
tap("rules-done", () => show("setup"));
tap("open-categories", () => { renderCategories(); show("categories"); });
tap("categories-done", () => { renderSetup(); show("setup"); });

// --- Kategorien ------------------------------------------------------------

function setOff(off) {
  settings.off = off;
  saveSettings();
  renderCategories();
}

function renderCategories() {
  const off = new Set(settings.off);
  $("category-list").replaceChildren(...categories.map((c, i) => {
    const button = toggleButton(c.name, !off.has(c.id), () => {
      setOff(off.has(c.id) ? settings.off.filter((id) => id !== c.id) : [...settings.off, c.id]);
      $("category-list").children[i].focus({ preventScroll: true });
    });
    const count = document.createElement("small");
    count.textContent = ` ${fmt(c.pairs.length)} Wörter`; // Leerzeichen trennt beim Vorlesen
    button.querySelector("span").append(count);
    return button;
  }));
  $("category-problem").textContent = activeCategories().length ? "" : "Wähle mindestens eine Kategorie.";
  const used = new Set(history.played);
  const all = categories.flatMap((c) => c.pairs);
  $("history-info").textContent = `${fmt(all.filter((p) => used.has(L.wordKey(p.word))).length)} von ${fmt(all.length)} Wörtern gespielt`;
  $("reset-history").hidden = used.size === 0;
}
$("all").addEventListener("click", () => setOff([]));
$("none").addEventListener("click", () => setOff(categories.map((c) => c.id)));
$("reset-history").addEventListener("click", async () => {
  if (!(await ask("Verlauf zurücksetzen? Dann können alle Wörter wieder drankommen.", "Zurücksetzen"))) return;
  history = { ...L.emptyHistory(), last: history.last };
  save("history", history);
  renderCategories();
});

// --- Runde -----------------------------------------------------------------

function setRound(next) {
  round = next;
  save("round", round);
  if (round?.phase === "play") save("starter", (lastStarter = round.names[round.starter]));
  renderRound();
}

function startRound(names) {
  const created = L.createRound({
    names, imposterCount: settings.imposters, pool: activeCategories().flatMap((c) => c.pairs), history, lastStarter,
  });
  history = created.history;
  save("history", history);
  setRound(created.round);
}

const card = createCard({
  card: $("card"), slider: $("slider"), hold: $("hold"),
  onOpen: fitSecret,
  onSeen() {
    if (seen) return;
    seen = true;
    $("next").disabled = false;
  },
  onHold(on) {
    const s = L.secretFor(round, round.current);
    $("spoken").textContent = on ? `${s.label}: ${s.word}. ${s.note}` : "";
  },
});

function fitSecret() {
  const box = $("secret");
  fit($("secret-word"), 52, 20, () => box.firstElementChild.offsetHeight > box.clientHeight - 18);
}

function fitScreen() {
  if (!round) return;
  if (round.phase === "reveal") fit($("who-name"), 46, 22, () => $("who-name").offsetHeight > 104);
  if (round.phase === "play") fit($("starter"), 72, 30);
  if (round.phase === "unmask") fit($("unmask-names"), 60, 26, () => $("unmask-names").offsetHeight > innerHeight * 0.55);
  if (round.phase === "word") fit($("final-word"), 64, 26);
}

function renderRound() {
  card.close(); // vor dem Austausch des Wortes
  if (!round) {
    $("secret-word").textContent = "";
    renderSetup();
    show("setup");
  } else if (round.phase === "reveal") {
    seen = false;
    const s = L.secretFor(round, round.current);
    $("secret").classList.toggle("imposter", L.isImposter(round, round.current));
    $("secret-label").textContent = s.label;
    $("secret-word").textContent = s.word;
    $("secret-note").textContent = s.note;
    $("who-name").textContent = round.names[round.current];
    $("progress").textContent = `${round.current + 1} von ${round.names.length}`;
    $("next").textContent = round.current < round.names.length - 1 ? "Weitergeben" : "Spiel starten";
    $("next").disabled = true;
    show("reveal");
  } else if (round.phase === "play") {
    $("starter").textContent = round.names[round.starter];
    show("play");
  } else if (round.phase === "unmask") {
    const many = round.imposters.length > 1;
    $("unmask-label").textContent = many ? "Imposter waren" : "Imposter war";
    $("unmask-names").replaceChildren(...round.imposters.map((i) => {
      const div = document.createElement("div");
      div.textContent = round.names[i];
      return div;
    }));
    $("unmask-hint").textContent = "Erwischt? Dann jetzt noch einmal das Wort raten, bevor ihr es zeigt.";
    show("unmask");
  } else {
    $("final-word").textContent = round.word;
    $("final-hint").textContent = round.hint;
    show("word");
  }
  fitScreen();
  updateWakeLock();
}

for (const id of ["next", "unmask-button", "show-word"]) tap(id, () => setRound(L.advance(round)));
tap("again", () => (activeCategories().length ? startRound(round.names) : setRound(null)));
tap("to-setup", () => setRound(null));
for (const b of document.querySelectorAll(".quit")) {
  b.addEventListener("click", async () => {
    if (await ask("Runde beenden? Das Wort gilt als gespielt.", "Beenden")) setRound(null);
  });
}
addEventListener("resize", fitScreen);

// --- Bildschirm wach halten, solange das iPhone herumgeht --------------------

let wakeLock = null;
async function updateWakeLock() {
  const wanted = () => round?.phase === "reveal" && !document.hidden;
  if (!wanted()) { wakeLock?.release().catch(() => {}); wakeLock = null; return; }
  if (!navigator.wakeLock || (wakeLock && !wakeLock.released)) return;
  try {
    const lock = await navigator.wakeLock.request("screen");
    if (wanted()) wakeLock = lock; else lock.release();
  } catch { /* z. B. Stromsparmodus */ }
}

// --- Offline und Updates -----------------------------------------------------
// Eine neue Version wird im Hintergrund geladen und gilt ab dem nächsten Öffnen.
// Die laufende Seite hat alles im Speicher und wird nie neu geladen.

let registration = null;
async function setupOffline() {
  if (!("serviceWorker" in navigator)) return;
  const activate = (worker) => worker?.postMessage("activate");
  try {
    registration = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
    const watch = (worker) => worker?.addEventListener("statechange", () => { if (worker.state === "installed") activate(worker); });
    activate(registration.waiting);
    watch(registration.installing);
    registration.addEventListener("updatefound", () => watch(registration.installing));
    // register() allein sucht bei bekannter Adresse nicht nach einer neuen Version.
    if (registration.active) registration.update().catch(() => {});
  } catch { /* ohne Offline-Modus weiter */ }
}

document.addEventListener("visibilitychange", () => {
  updateWakeLock();
  if (!document.hidden) registration?.update().catch(() => {});
});

// --- Los -------------------------------------------------------------------

$("retry").addEventListener("click", () => location.reload());
try {
  [categories] = await Promise.all([loadCategories(), document.fonts.load("600 40px Fraunces").catch(() => {})]);
  renderRound();
  setupOffline();
  navigator.storage?.persist?.().catch(() => {});
} catch {
  show("failed");
}
