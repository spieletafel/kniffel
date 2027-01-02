# Kniffel-Zähler

Eine responsive Web-App (PWA) zum Zählen der Punkte beim Kniffel nach der Spielanleitung. Für 1 bis 6 Spieler, auf Handy, Tablet und Desktop. Nach dem ersten Laden funktioniert sie auch offline und lässt sich auf dem Startbildschirm installieren.

Live-Version: <https://spieletafel.github.io/kniffel/> (siehe [Veröffentlichung](docs/veroeffentlichen.md)).

## Funktionen

- **1 bis 6 Spieler**, optional mit Namen (max. 20 Zeichen). Die Reihenfolge der Namen ist die Zugreihenfolge
- **13 Runden**, je Spieler ein Feld pro Zug
- **Der Spielblock ist die einzige Ansicht.** Ein Tipp auf ein freies Feld des Spielers am Zug öffnet den Eintrag-Dialog
- **Eintrag-Dialog:** oben das Punktefeld für die Direkteingabe per Zahlenblock, darunter eine Matrix mit 5 Würfeln × 6 Augen. Aus den Würfeln berechnet die App die Punkte. „Streichen“ trägt 0 Punkte ein, auch bei ungültigem Wurf
- **Mögliche Punkte des Wurfs:** Auf breiten Bildschirmen zeigt die erste Spalte unter jedem Feldnamen die Punkte des aktuellen Wurfs
- **Oberer Bonus** (63 Punkte oder mehr: +35) und **Kniffel-Bonus** (+50 nach der Anleitung, wahlweise +100) mit der Joker-Regel. Bei Direkteingabe ohne Würfel per Schalter
- **Rechenschritte** (einklappbar): Jeder Zug mit Rechenweg, Veränderung und Zwischenstand
- **Rückgängig:** die letzte Aktion lässt sich zurücknehmen
- **Endstand** mit Rangliste, Aufschlüsselung je Spieler und Rückspiel
- **Automatisches Speichern** im Browser, auch nach dem Neuladen
- Hell und dunkel (folgt der Systemeinstellung)

Der Wurf bleibt für den Zug erhalten, bis eingetragen oder mit „Wurf löschen“ entfernt wird. Nur das Bestätigen von Zurücknehmen und Neustart öffnet zusätzlich ein kleines Fenster.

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
| Kniffel-Bonus (weiterer Kniffel, Feld schon 50, Zahlenfeld noch frei) | 50 |
| Variante: Bonus für jeden weiteren Kniffel | 100 |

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
| `index.html` | Oberfläche: Startseite, Spielblock, Eintrag-Dialog, Bestätigung |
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
