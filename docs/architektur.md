# Aufbau der Software

Die App ist eine Webseite ohne Build-Schritt. Sie besteht aus HTML, CSS und ES-Modulen. Die Spiellogik ist vollständig von der Oberfläche getrennt.

## Schichten

| Schicht | Datei | Aufgabe |
| --- | --- | --- |
| Logik | `js/game.js` | Ereignisse, Punkte, Bonus, Joker-Regel, Rangliste, Rechenschritte. Keine Abhängigkeit zum DOM |
| Oberfläche | `js/app.js` | Zeichnet den Zustand, nimmt Eingaben entgegen, ruft die Logik auf, speichert |
| Darstellung | `css/style.css` | Layout, Farben, Responsive-Regeln, Dark Mode |
| Struktur | `index.html` | Startseite, Spielblock, Eintrag-Dialog, Bestätigungsdialog |
| Offline | `sw.js`, `manifest.webmanifest` | Service Worker und Installation |

## Ereignisse

Ein Spiel hat die Form `{ players, events }`. Jeder Eintrag in `events` ist ein Zug:

| Feld | Bedeutung |
| --- | --- |
| `player` | Index des Spielers in `players` |
| `category` | Schlüssel des Feldes, zum Beispiel `fullHouse` |
| `dice` | Die fünf gewählten Augenzahlen, oder `null` bei reiner Direkteingabe |
| `points` | Punkte des Feldes, bei der Eingabe berechnet |
| `bonus` | 0 oder 100 (Kniffel-Bonus: im Joker-Fall durch die Würfel, sonst per Schalter) |
| `manual` | `true`, wenn die Punkte nicht aus den Würfeln berechnet wurden (Direkteingabe oder Abweichung) |

Wer am Zug ist, ergibt sich aus der Anzahl der Einträge: `Eintragszahl mod Spielerzahl`. Das Spiel ist nach `13 × Spielerzahl` Einträgen beendet.

`analyze(game)` berechnet den Stand bei jeder Anzeige neu. Dazu gehören Summen, Bonus, Gesamt und der aktuelle Spieler. „Letzte Aktion“ entfernt den letzten Eintrag (`undoLast`).

## Ablauf einer Aktion

1. Die Oberfläche fragt mit `scoreOptions` die Punkte und erlaubten Felder ab. Das passiert schon bei der Würfelwahl.
2. `scoreEntry` prüft Feld, Würfel, Joker-Regel, Höchstwert und Bonus. Es gibt ein neues Spielobjekt zurück. Ungültige Eingaben werfen einen `RangeError` mit deutscher Meldung.
3. `app.js` speichert das Spiel und zeichnet die Oberfläche neu. Fehler erscheinen als kurzer Hinweis.

## Speicher

- Schlüssel im `localStorage`: `kniffel-zaehler:v1`.
- `restoreGame` führt alle gespeicherten Züge erneut aus und vergleicht die Punkte. Stimmt etwas nicht, gilt der Stand als beschädigt. Er wird verworfen.
- Die Daten bleiben im Browser des Geräts. Es gibt keinen Server.

## Rechenschritte

`calculationSteps(game)` erzeugt pro Zug genau einen Schritt mit Titel, Rechenweg, Veränderung und Zwischenstand, neueste zuerst. Die Veränderung ist die Änderung des Gesamtstands dieses Spielers. Der Rechenweg nennt auch den Kniffel-Bonus und den Oberen Bonus, wenn der Zug sie auslöst.

## Service Worker

`sw.js` liefert zuerst aus dem Netz und fällt auf den Cache zurück. Der Cache heißt `kniffel-zaehler-v2`. Bei Änderungen an den App-Dateien genügt Netz zuerst. Den Cache-Namen erhöht man, wenn sich die Dateiliste oder das Verhalten grundlegend ändert.

## Tests

- `npm test` führt die Logik-Tests mit dem Node-Test-Runner aus (`test/game.test.js`). Sie laufen auch in GitHub Actions (`.github/workflows/test.yml`).
- Die Oberfläche wurde einmalig im Browser geprüft. Diese Browser-Tests liegen bewusst nicht im Repo.
