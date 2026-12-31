import test from "node:test";
import assert from "node:assert/strict";
import * as L from "../js/logic.js";

const pool = (n, p = "w") => Array.from({ length: n }, (_, i) => ({ word: `${p}${i}`, hint: `h${i}` }));
const names = (n) => Array.from({ length: n }, (_, i) => `P${i}`);
const start = (o = {}) =>
  L.createRound({ names: names(5), imposterCount: 2, pool: pool(20), history: L.emptyHistory(), ...o });

// Grobe Gleichverteilung: 5 % Abstand sind bei 20.000 Zügen über 6 Standardabweichungen.
function assertEven(counts, total) {
  const expected = total / counts.length;
  for (const c of counts) assert.ok(Math.abs(c - expected) < total * 0.05, `${counts}`);
}

test("Obergrenze der Imposter", () => {
  assert.deepEqual([3, 4, 5, 6, 7, 8, 9].map(L.maxImposters), [1, 1, 2, 2, 3, 3, 4]);
  assert.equal(L.clampImposters(4, 5), 2);
  assert.equal(L.clampImposters(0, 5), 1);
  assert.equal(L.clampImposters(2, 3), 1);
});

test("Namen: keine leeren, doppelten oder zu langen", () => {
  let { players } = L.addPlayer([], "  Anna   Lena ");
  assert.equal(players[0].name, "Anna Lena");
  assert.ok(L.addPlayer(players, "anna lena").error);
  assert.ok(L.addPlayer(players, "   ").error);
  assert.ok(L.addPlayer(players, "x".repeat(25)).error);
});

test("Start nennt, was fehlt", () => {
  assert.match(L.startProblem(1, 3), /2 Mitspieler/);
  assert.match(L.startProblem(2, 3), /1 Mitspieler/);
  assert.match(L.startProblem(3, 0), /Kategorie/);
  assert.equal(L.startProblem(3, 1), null);
});

test("Rollenzahl stimmt, Rollen und Startspieler sind gleichverteilt und unabhängig", () => {
  const N = 20000;
  const role = Array(5).fill(0);
  const starter = Array(5).fill(0);
  let starterIsImposter = 0;
  for (let i = 0; i < N; i++) {
    const { round } = start();
    assert.equal(new Set(round.imposters).size, 2);
    round.imposters.forEach((p) => role[p]++);
    starter[round.starter]++;
    if (L.isImposter(round, round.starter)) starterIsImposter++;
  }
  assertEven(role, N * 2);
  assertEven(starter, N);
  assert.ok(Math.abs(starterIsImposter / N - 0.4) < 0.03);
});

test("Niemand fängt zweimal hintereinander an, die Imposter bleiben davon unberührt", () => {
  const N = 20000;
  const starter = Array(5).fill(0);
  const role = Array(5).fill(0);
  let lastStarter = null, samePair = 0, before = "";
  for (let i = 0; i < N; i++) {
    const { round } = start({ lastStarter });
    assert.notEqual(round.names[round.starter], lastStarter);
    lastStarter = round.names[round.starter];
    starter[round.starter]++;
    round.imposters.forEach((p) => role[p]++);
    if (String(round.imposters) === before) samePair++;
    before = String(round.imposters);
  }
  assertEven(starter, N);
  assertEven(role, N * 2);
  assert.ok(Math.abs(samePair / N - 0.1) < 0.02);
  assert.equal(L.pickStarter(["A"], "A"), 0);
});

test("Zu viele gewünschte Imposter werden begrenzt", () => {
  assert.equal(start({ names: names(4), imposterCount: 3 }).round.imposters.length, 1);
});

test("Imposter sehen das Hilfswort, alle anderen das Wort", () => {
  const { round } = start();
  round.names.forEach((_, i) => {
    const s = L.secretFor(round, i);
    assert.equal(s.word, L.isImposter(round, i) ? round.hint : round.word);
    assert.equal(s.label, L.isImposter(round, i) ? "Du bist Imposter" : "Dein Wort");
  });
});

test("Kein Wort doppelt, bis der Vorrat leer ist, dann die ältesten zuerst", () => {
  const p = pool(30);
  let history = L.emptyHistory();
  const order = [];
  for (let i = 0; i < 300; i++) {
    history = JSON.parse(JSON.stringify(history)); // wie nach einem Neustart
    const r = L.pickWord(p, history);
    history = r.history;
    order.push(r.pick.word);
  }
  assert.equal(new Set(order.slice(0, 30)).size, 30);
  assert.deepEqual(new Set(order.slice(30, 45)), new Set(order.slice(0, 15)));
  for (let i = 1; i < order.length; i++) assert.notEqual(order[i], order[i - 1]);
});

test("Leerer Vorrat betrifft nur die aktiven Kategorien", () => {
  const a = pool(4, "a");
  const b = pool(4, "b");
  let history = L.emptyHistory();
  for (let i = 0; i < 9; i++) history = L.pickWord(a, history).history;
  const seen = new Set();
  for (let i = 0; i < 4; i++) {
    const r = L.pickWord([...a, ...b], history);
    history = r.history;
    seen.add(r.pick.word);
  }
  assert.ok([...seen].some((w) => w.startsWith("b")));
  assert.equal(new Set(history.played).size, history.played.length);
});

test("Auch nach dem Zurücksetzen nicht zweimal dasselbe Wort, Vorrat 1 funktioniert", () => {
  const p = pool(2);
  for (let i = 0; i < 50; i++) assert.equal(L.pickWord(p, { played: [], last: "w0" }).pick.word, "w1");
  assert.equal(L.pickWord(pool(1), { played: ["w0"], last: "w0" }).pick.word, "w0");
});

test("Wort zählt ab Rundenbeginn als gespielt", () => {
  const { round, history } = start();
  assert.deepEqual(history.played, [L.wordKey(round.word)]);
});

test("Ablauf und Wiederherstellen in jeder Phase", () => {
  let { round } = start();
  const phases = [];
  for (let i = 0; i < 8; i++) {
    assert.deepEqual(L.restoreRound(JSON.parse(JSON.stringify(round))), round);
    phases.push(round.phase + round.current);
    round = L.advance(round);
  }
  assert.deepEqual(phases, ["reveal0", "reveal1", "reveal2", "reveal3", "reveal4", "play4", "unmask4", "word4"]);
  assert.equal(L.advance(round).phase, "word");
});

test("Beschädigte Speicherstände werden verworfen", () => {
  const { round } = start();
  for (const bad of [null, 5, {}, { ...round, phase: "x" }, { ...round, current: 9 }, { ...round, word: "" }, { ...round, names: null }]) {
    assert.equal(L.restoreRound(bad), null);
  }
});
