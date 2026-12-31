# Kniffel-Zähler

Eine responsive Web-App (PWA) zum Zählen der Punkte beim Kniffel nach der Spielanleitung. Für 1 bis 6 Spieler, auf Handy, Tablet und Desktop. Nach dem ersten Laden funktioniert sie auch offline und lässt sich auf dem Startbildschirm installieren.

Live-Version: <https://spieletafel.github.io/kniffel/> (siehe [Veröffentlichung](docs/veroeffentlichen.md)).

## Funktionen

- **1 bis 6 Spieler**, optional mit Namen (max. 20 Zeichen). Die Reihenfolge der Namen ist die Zugreihenfolge
- **13 Runden**, je Spieler ein Feld pro Zug. Die App rechnet die Punkte aus den fünf gewählten Augenzahlen
- **Oberer Bonus** (63 Punkte oder mehr: +35) und **Kniffel-Bonus** (+100) mit der Joker-Regel
- **Feldliste** mit Punkten je Zug. Gesperrte Felder bleiben sichtbar, sind aber nicht wählbar
- **Punktetabelle** mit allen Feldern und Summen je Spieler, aktueller Spieler hervorgehoben
- **Rechenschritte:** Jeder Zug steht mit Rechenweg, Veränderung und Zwischenstand. Auf großen Bildschirmen neben der Tabelle
- **Rückgängig:** die letzte Aktion lässt sich zurücknehmen
- **Endstand** mit Rangliste, Aufschlüsselung je Spieler und Rückspiel
- **Automatisches Speichern** im Browser, auch nach dem Neuladen
- Hell und dunkel (folgt der Systemeinstellung)

Die Bedienung findet im Aktionsbereich unter der Tabelle statt. Es gibt keine Popups für Würfel oder Feld. Nur das Bestätigen von Zurücknehmen und Neustart öffnet ein kleines Fenster.

## Regeln

Die vollständige Umsetzung, die Joker-Regel und die offenen Punkte stehen in [docs/regeln.md](docs/regeln.md).

| Feld | Punkte |
| --- | --- |
| Einser bis Sechser | Anzahl × Augenzahl |
| Dreierpasch / Viererpasch / Chance | Augensumme |
| Full House | 25 |
| Kleine Straße / Große Straße | 30 / 40 |
| Kniffel | 50 |
| Oberer Bonus (ab 63 Punkten) | 35 |
| Kniffel-Bonus (weiterer Kniffel, Feld schon 50) | 100 |

## Starten

Die App besteht aus statischen Dateien ohne Build-Schritt.

```bash
npm start            # startet einen lokalen Server auf http://localhost:8080
```

Oder mit einem beliebigen Webserver, zum Beispiel `python3 -m http.server 8080`.

### Auf dem Handy installieren

Die Installation als App und der Offline-Betrieb (Service Worker) brauchen einen **sicheren Kontext**: HTTPS oder `localhost`. Über `http://<IP>` im lokalen Netz funktioniert die App, aber ohne Offline-Betrieb und ohne Installation.

- **iPhone/iPad (Safari):** Teilen → „Zum Home-Bildschirm“
- **Android (Chrome):** Menü → „App installieren“

## Tests

Die Spiellogik liegt in `js/game.js` und hat keine Abhängigkeit zur Oberfläche. Tests laufen mit dem eingebauten Test-Runner von Node.js (≥ 18):

```bash
npm test
```

Auf GitHub laufen die Tests bei jedem Push (`.github/workflows/test.yml`).

## Aufbau

| Datei | Zweck |
| --- | --- |
| `index.html` | Oberfläche: Startseite, Spielansicht, Endstand, Bestätigungsdialog |
| `css/style.css` | Layout, Farben, Responsive-Regeln, Dark Mode |
| `js/game.js` | Spiellogik: Felder, Punkte, Bonus, Joker-Regel, Rangliste, Rechenschritte |
| `js/app.js` | Verbindung von Oberfläche und Logik, Speichern im `localStorage` |
| `sw.js` | Service Worker für den Offline-Betrieb |
| `manifest.webmanifest` | Installations-Metadaten (Name, Icons, Farben) |
| `icons/` | App-Icons (SVG und PNG) |
| `test/game.test.js` | Tests für die Punkteregeln |
| `docs/` | Ausführliche Dokumentation |
| `LICENSE` | MIT-Lizenz |

## Dokumentation

| Datei | Inhalt |
| --- | --- |
| [README.md](README.md) | Überblick, Start, Tests, Dateien |
| [docs/regeln.md](docs/regeln.md) | Umsetzung der Spielregeln, Joker-Regel, offene Punkte, bekannte Grenzen |
| [docs/veroeffentlichen.md](docs/veroeffentlichen.md) | Veröffentlichung als GitHub Pages |
| [docs/architektur.md](docs/architektur.md) | Aufbau der Software, Ereignisse, Speicher, Service Worker |

## Marke und Hinweis

„Kniffel“ ist eine Marke bzw. ein geschützter Begriff des jeweiligen Rechteinhabers. Diese App ist ein **inoffizielles** Hilfsmittel zum Zählen der Punkte. Sie wurde nicht vom Hersteller des Spiels entwickelt, geprüft oder unterstützt und steht in keiner Verbindung zu ihm. Die App ist unter der MIT-Lizenz veröffentlicht (siehe `LICENSE`).
