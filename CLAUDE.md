# Imposter: Wissen für spätere Änderungen

Statische Web-App ohne Build und ohne Abhängigkeiten, ausgeliefert über GitHub Pages aus `main` im Unterordner `/imposter/`. Alle Pfade bleiben relativ. Texte: Deutsch, per Du, kurz.

## Wörter: jeder muss sie kennen

Eine gemischte Runde (15 bis 65 Jahre, keine Fachleute) muss das Wort sofort kennen und spontan etwas dazu sagen können. Vorgabe des Nutzers, Beispiel: nicht „Vibrationsalarm“, sondern „Erdbeben“. Raus fallen Fachwörter, Nischentitel, wenig bekannte Orte und Personen, Veraltetes und lange, sperrige Begriffe. Mehrdeutige Wörter („Bank“, „Krebs“) sind ausdrücklich erlaubt.

## Hilfswörter: der Maßstab

Sie entscheiden, ob das Spiel Spaß macht. **Wer Kategorie und Hilfswort kennt, soll mindestens fünf andere Begriffe der Kategorie für genauso plausibel halten.** Die Kategorie zählt mit, weil alle sie kennen, wenn nur eine aktiv ist.

- Arbeitsregel, die sich in Tests bewährt hat: Das Hilfswort stimmt für das Wort, aber **zuerst denkt man dabei an andere**. Geeignet sind Situation, Gefühl, Material, Nebensache.
- Jedes unverwechselbare Merkmal fällt durch, auch ein originelles (Donut = Loch, Pfeffer = Niesen, Notar = Unterschrift).
- Verboten: Synonyme, Oberbegriffe, Definitionen, Kategoriename, Wortteile. Bei echten Personen nichts Abwertendes.
- Das eigene Gefühl ist zu optimistisch. In der ersten Fassung erriet ein frischer Subagent mit drei Versuchen über die Hälfte der Paare. Neue Paare deshalb immer blind testen: nur Kategorie und Hilfswort geben, höchstens 2 von 10 Treffern.
- Bei sehr bekannten Begriffen (Länder, Tiere, Marken) verrät fast jedes konkrete Merkmal das Wort. Dort hilft nur etwas Alltägliches, das auf viele passt (Budapest = Treppen).
- Paare von Hand schreiben, nicht aus Schablonen. Keine Varianten zum Auffüllen.

`node tools/check-words.mjs` prüft die formalen Regeln, nicht die Qualität.

## Leicht zu übersehen

- Bei jeder Veröffentlichung `VERSION` in `sw.js` erhöhen. Neue Dateien dort in die Liste eintragen (`npm test` meldet fehlende).
- Die Seite lädt sich nie selbst neu. Ein Update gilt ab dem nächsten Öffnen, damit keine Runde abbricht. Das Format von `imposter.round` im localStorage muss deshalb mit der Vorversion verträglich bleiben, sonst verwirft `restoreRound` die laufende Runde.
- Niemand fängt zweimal hintereinander an (`imposter.starter`). Die Imposter-Auslosung bleibt dagegen bewusst reiner Zufall ohne Gedächtnis, sonst ließe sich aus der letzten Runde ablesen, wer es eher nicht ist (Entscheidung des Nutzers).
- Verlauf und Kategorieauswahl hängen am Wort und an der Kategorie-ID. Gespeichert sind die *abgewählten* Kategorien, damit neue automatisch aktiv sind.
- Die Karte ist absichtlich ein Schieber mit Fenster und Griff unten: So bleibt der Finger unter dem Wort, und die Hand verdeckt es nie. Der Weg in `js/card.js` hängt an den Maßen von `.card` in `style.css`.
- Das Wort auf der Karte ist für Imposter rot (`--imposter`) und für alle anderen blau (`--crew`), so vom Nutzer gewünscht (weicht vom ursprünglichen Auftrag ab). Beide Farben sind etwa gleich hell. Aufbau und alles andere müssen gleich bleiben. Keine Kategorie anzeigen.
- `card.close()` muss vor jedem Austausch des Wortes laufen, sonst blitzt beim Zurückfallen das nächste Wort auf.
- Bewusst nicht gebaut: Online-Modus, Konten, Punkte, Timer, Abstimmung, Sounds, Werbung, weitere Sprachen, eigene Wörter.
