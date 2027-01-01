# BoardGame-Manager

[![Letzter Commit](https://img.shields.io/github/last-commit/Speedelfe/BoardGame-Manager?style=flat-square)](https://github.com/Speedelfe/BoardGame-Manager/commits/)
[![Build](https://img.shields.io/github/actions/workflow/status/Speedelfe/BoardGame-Manager/build.yml?style=flat-square)](https://github.com/Speedelfe/BoardGame-Manager/actions/workflows/build.yml)

Eine kleine Desktop-App, um die eigene Brettspielsammlung zu verwalten.
Geschrieben in TypeScript mit [Vue](https://vuejs.org/) und [Electron](https://www.electronjs.org/).

Die ursprüngliche Fassung war in F# mit Avalonia.FuncUI geschrieben. Sie ist über die Git-Historie
weiter erreichbar.

## Was die App kann

- Spiele mit Name und Spieleranzahl (eine Zahl, von-bis oder nach oben offen) anlegen, bearbeiten und löschen.
  Mit „Speichern & nächstes Spiel“ lassen sich mehrere neue Spiele hintereinander eintragen.
- Freiwillig zu jedem Spiel: Spieldauer in Minuten (eine Zahl, von-bis oder nach oben offen), Genre und Nebengenres,
  der Spielmodus (kooperativ oder kompetitiv), eine eigene Bewertung von 1 bis 10, das Regal, zuletzt gespielt,
  eine Beschreibung (der Text von der Verpackung) und eine eigene Notiz (Erfahrungen und Tipps)
- Mit dem Knopf „Heute gespielt“ bei einem Spiel „zuletzt gespielt“ auf heute setzen
- Regale (Schrankplätze) anlegen, umbenennen und löschen und sehen, welche Spiele darin stehen
- Alle Spiele in einer alphabetisch sortierten Liste anzeigen
- Ein passendes Spiel für eine Runde finden: nach Anzahl der Spieler, verfügbarer Zeit, Genres und Spielmodus suchen.
  Das am längsten nicht gespielte Spiel steht oben.
- Die Sammlung automatisch in Dateien speichern und beim Start wieder laden
- Backups der ganzen Sammlung anlegen und wiederherstellen (Bereich „Daten“, siehe unten)

## Dev-Version herunterladen

Unter [Releases → „dev“](https://github.com/Speedelfe/BoardGame-Manager/releases/tag/dev) liegt immer der
neueste Stand von `main`, gebaut nach jeder Änderung, sobald Typprüfung und Tests durchgelaufen sind:

- **Windows:** `BoardGame-Manager.exe` herunterladen und starten. Die Datei ist nicht signiert, Windows
  warnt deshalb vermutlich beim ersten Start.
- **Linux:** `BoardGame-Manager.AppImage` herunterladen, ausführbar machen
  (`chmod +x BoardGame-Manager.AppImage`) und starten.

Die Dev-Version nutzt dieselbe Sammlung wie eine selbst gebaute App und kann Fehler enthalten. Deshalb
vorher ein [Backup](#backups) anlegen.

## Wo die Sammlung gespeichert wird

Die Sammlung liegt in zwei Dateien im Benutzerordner, egal von wo die App gestartet wird:
die Spiele in `games.json`, die Regale in `shelves.json`.

- Windows: `C:\Users\<Name>\AppData\Roaming\BoardGame-Manager\`
- Linux: `~/.config/BoardGame-Manager/`

Bei jedem Speichern bleibt der Stand davor als Sicherungskopie (`games.json.bak` bzw.
`shelves.json.bak`) im selben Ordner liegen.

Kann eine der Dateien beim Start nicht gelesen werden, zeigt die App eine Fehlermeldung und sperrt
das Speichern, damit die Dateien nicht überschrieben werden.

## Backups

Unter „Daten“ legt „Backup anlegen …“ eine einzelne Datei mit allen Spielen und Regalen an, zum
Beispiel `BoardGame-Manager-Backup-2026-12-31.json`. Wohin, wählt man selbst. Am besten an einen
anderen Ort als den Rechner, etwa auf einen USB-Stick oder in einen Cloud-Ordner.

„Backup wiederherstellen …“ ersetzt nach einer Nachfrage alle Spiele und Regale durch die aus dem
Backup. Vorher kopiert die App `games.json` und `shelves.json`, so wie sie gerade sind, in einen
eigenen Ordner, z. B. `Sicherungen\vor-Wiederherstellung-2026-12-31_14-03-05\`. Das klappt auch,
wenn die Sammlung beim Start nicht gelesen werden konnte. So lässt sich eine kaputte Datei
reparieren.

Die Datei liegt am selben Ort wie in der früheren F#-Fassung, eine vorhandene Sammlung wird also
weiter gelesen. Ältere Dateien kennen bei der Spieleranzahl nur eine Zahl. Sie gilt als Höchstzahl
(aus 4 wird „1–4 Spieler") und wird beim nächsten Speichern auf die neue Form umgestellt. Danach
kann die F#-Fassung die Datei nicht mehr lesen.

## Entwicklung

Benötigt wird [Node.js](https://nodejs.org/) ab Version 22.12 (am besten die aktuelle LTS-Version).

Einmalig nach dem Klonen die Pakete laden:

```
npm install
```

| Aufgabe                                  | Befehl               |
| ---------------------------------------- | -------------------- |
| Starten (Änderungen erscheinen sofort)   | `npm run dev`        |
| Starten mit Testsammlung (`.dev-data/`)  | `npm run dev:test`   |
| Tests ausführen                          | `npm test`           |
| Typen prüfen                             | `npm run typecheck`  |
| Bauen                                    | `npm run build`      |
| Gebaute App starten                      | `npm start`          |
| Programm für Windows (`.exe`) erstellen  | `npm run dist`       |
| Programm für Linux (AppImage) erstellen  | `npm run dist:linux` |

`npm run dist` erstellt `dist/BoardGame-Manager.exe`, `npm run dist:linux` erstellt
`dist/BoardGame-Manager.AppImage`. Beide Dateien lassen sich ohne Installation starten und an einen
beliebigen Ort kopieren.

## Aufbau

Der Code ist in Schichten aufgeteilt. Jede Schicht kennt nur die Schichten, die in dieser Liste
über ihr stehen:

- `src/domain` – die Fachlogik: Spiel, Name, Spieleranzahl, Spieldauer, Genres, Sammlung und ihre
  Regeln. Kennt weder Vue noch Dateien.
- `src/application` – die Abläufe: Spiel speichern, Spiel löschen.
- `src/infrastructure` – die Technik: Speichern als JSON-Datei und die Verbindung zwischen
  Oberfläche und Hintergrundteil.
- `src/ui` – die Oberfläche: Vue-Komponenten und der Programmablauf (`gameManager.ts`).
- `src/main` und `src/preload` – der Start von Electron: Fenster öffnen und alles zusammenstecken.
- `tests` – Tests (Vitest), aufgeteilt wie `src`.

## Lizenz

[MIT](LICENSE)
