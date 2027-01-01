# Ideen & geplante Features

`[ ]` = offen, `[x]` = erledigt.
Ist ein Feature fertig, bekommt es ein Häkchen und wandert nach „Erledigt“.

## Next Steps

In dieser Reihenfolge, bevor weitere Spiele eingetragen werden.
Danach geht es mit dem Eintragen weiter (am besten in Etappen von 10–20 Spielen).

1. [ ] Kombinierbare Spiele: Feld „Kombinierbar mit“ für eigenständige Spiele, die man auch zusammen spielen kann (z. B. Kakerlakensalat + Kakerlakensuppe). Die Verbindung wird automatisch bei beiden Spielen angezeigt
2. [ ] Spiel kopieren: ein bestehendes Spiel als Vorlage für ein neues nehmen (z. B. für Erweiterungen, die viele Angaben mit dem Grundspiel gemeinsam haben)
   - Noch klären: Was wird nicht mitkopiert? (Vorschlag: Name leer lassen bzw. „Kopie von …“; „Zuletzt gespielt“, Bewertung und Notiz nicht übernehmen)
3. [ ] Altersangabe bei Spielen, auch als Filter (z. B. „alle Spiele ab 16 Jahren“)

## Später

- [ ] Regale Zimmern zuordnen (z. B. Wohnzimmer, Büro)
- [ ] Auswertungsbereich: Anzahl der Spiele, aufgeteilt nach Genre und ggf. nach weiteren Spielkriterien
- [ ] Oberfläche (UI) überarbeiten
  - Knöpfe im Spiel-Formular (Speichern, Speichern & nächstes Spiel, Abbrechen) fest am unteren Fensterrand, nur die Felder darüber scrollen. So sind die Knöpfe bei jeder Fenstergröße zu sehen. Die Fehlermeldung kommt mit in die feste Leiste
  - Spiel-Detailansicht: Platzierung und Reihenfolge der Felder
  - Erweiterungsanzeige in Spiel-Detailansicht
  - Menü-Button/Tabs Darstellung
- [ ] Mehrfachbearbeitung (Stapelbearbeitung): mehrere Spiele auswählen und bei allen gleichzeitig etwas ändern, z. B. das Genre setzen
- [ ] Bilder zu den Spielen: ein Bild (z. B. Foto der Schachtel) pro Spiel hinzufügen und in der Detailansicht anzeigen, ggf. auch als kleines Vorschaubild in der Liste
- [ ] Automatische Backups: die App legt selbst regelmäßig ein Backup an (z. B. beim Start oder beim Beenden), zusätzlich zum Knopf „Backup anlegen“ im Bereich „Daten“
- [ ] Anzahl anzeigen: in der Hauptansicht die Gesamtzahl der eingetragenen Spiele, bei den Regalen die Anzahl der Spiele pro Regal
- [ ] Technik: auf TypeScript 7 umsteigen, sobald vue-tsc (der Typecheck für die .vue-Dateien) es unterstützt. Bis dahin überspringt Dependabot TypeScript 7.0 und 7.1 (Regel in `.github/dependabot.yml`)

## Erledigt

- [x] Regale: anlegen, umbenennen, löschen und Spiele einem Regal zuordnen
- [x] Spieleranzahl als von–bis (auch nach oben offen)
- [x] Ansicht „Spiel finden“
- [x] Knopf „Heute gespielt“
- [x] Spielmodus
- [x] Eigene Bewertung von 1 bis 10
- [x] Eigene Notiz neben der Beschreibung
- [x] Backup-Funktion: Sicherung aller Daten (Spiele, Regale usw.) anlegen und bei Bedarf wiederherstellen (Bereich „Daten“)
- [x] Mehrere Spiele hintereinander eingeben: Knopf „Speichern & nächstes Spiel“ (nur bei neuen Spielen, das neue Formular ist komplett leer)
- [x] Erweiterungen: Feld „Erweiterung von“ (Grundspiel aus der Sammlung wählen, z. B. Smart 10 Nature → Smart 10). In den Details steht bei der Erweiterung ihr Grundspiel und beim Grundspiel die Liste seiner Erweiterungen (anklickbar)
  - Nur eine Ebene: Eine Erweiterung kann keine eigenen Erweiterungen haben
  - In der Hauptliste stehen Erweiterungen eingerückt unter ihrem Grundspiel, in „Spiel finden“ werden sie ausgeblendet
  - Wird ein Grundspiel gelöscht, werden seine Erweiterungen mitgelöscht (die Rückfrage nennt sie)
