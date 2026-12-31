# Imposter

Ein Partyspiel für eine Runde und ein einziges iPhone. Alle bekommen dasselbe geheime Wort, nur die Imposter bekommen ein vages Hilfswort. Das iPhone geht reihum, danach wird geredet, verdächtigt und gleichzeitig gezeigt. Die App läuft ohne Internet, ohne Konto und ohne Werbung.

## Auf den Homescreen legen

1. Öffne die Adresse der App auf dem iPhone in **Safari**.
2. Tippe unten auf **Teilen** (Quadrat mit Pfeil nach oben).
3. Wähle **Zum Home-Bildschirm** und dann **Hinzufügen**.
4. Öffne die App ab jetzt über das gelbe Icon.

**Trag die Namen erst in der Homescreen-App ein.** iOS speichert ihre Daten getrennt von Safari. Namen, die du vorher in Safari eingibst, tauchen dort nicht auf.

## Wörter ergänzen

Jede Kategorie ist eine Textdatei im Ordner `words`. Eine Zeile ist ein Paar:

```
Pizza = Krümel
```

Links steht das Wort, rechts das Hilfswort: ein einzelnes Wort, das in die Richtung führt, aber nichts verrät. Danach:

1. `node tools/check-words.mjs` prüft Doppelungen und Regeln.
2. In `sw.js` die Zahl bei `VERSION` um eins erhöhen, sonst kommt die Änderung auf keinem iPhone an.
3. Hochladen. Die neue Version ist spätestens beim übernächsten Öffnen da.

## Entwickeln

Es gibt keinen Build-Schritt. `python3 -m http.server` im Ordner genügt, `npm test` prüft Spiellogik und Dateiliste.

Die Schrift Fraunces steht unter der SIL Open Font License, siehe `fonts/Fraunces-OFL.txt`.
