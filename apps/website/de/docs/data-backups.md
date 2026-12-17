---
source-hash: de86eb2425cb
---

# Daten, Datenschutz und Backups

## Was auf Ihrem Rechner bleibt

Ihre Daten sind eine einfache Datei — und sie bleiben Ihre. Dóru hat keine Konten,
kein Cloud-Backend, keine Telemetrie, keine Analytik und keine Update-Prüfungen.
Nichts wird irgendwohin hochgeladen, es sei denn, *Sie* konfigurieren einen
entfernten KI-Anbieter oder öffnen Inhalte aus dem Netz:

- **KI-Anbieter.** Nachrichten und die Baumdatensätze, die der Assistent über
  seine Werkzeuge abruft, werden an den von Ihnen konfigurierten Anbieter gesendet.
  Lokale Anbieter (Dóru AI, Ollama, LM Studio) laufen auf Ihrem Computer; Dóru AI
  lädt sein Modell einmalig von Hugging Face herunter, wenn Sie **Herunterladen**
  drücken, und arbeitet danach vollständig offline.
- **Remote-Medien.** Das Hinzufügen von Medien **Von URL** oder das Öffnen einer
  GEDCOM-Datei mit `http(s)`-Medien-URLs lädt diese Bilder aus dem Netz herunter.
  Fehlgeschlagene Downloads bleiben als externe Referenzen mit einem
  Platzhalterbild bestehen.
- **ACP-Agenten.** Ein ACP-Agent ist ein externes Programm, das Sie konfigurieren;
  seine eigene Netzwerkaktivität liegt außerhalb der Kontrolle von Dóru.
- **Projektdateien.** Die `.doru`-Datei ist eine einfache SQLite-Datenbank und
  nicht verschlüsselt. API-Schlüssel werden in `secrets.json` im Datenverzeichnis
  der App mit Modus `0600` als reines JSON gespeichert, nicht in einem
  verschlüsselten Schlüsselbund. Schützen Sie das Projekt und das Datenverzeichnis
  entsprechend.

## Wo die Daten liegen

Ein Projekt besteht aus der `.doru`-Datei und einem optionalen `media/`-Ordner
daneben. Das Datenverzeichnis der App enthält globale Dateien (die Tabelle der
Pfade steht in [Konfigurationsdateien](configuration.md)):

- `settings.json` — ausdrückliche Einstellungsüberschreibungen.
- `secrets.json` — API-Schlüssel für KI-Anbieter (Modus `0600`).
- `themes/` — Ihre Theme-Dateien.
- `models/` — das heruntergeladene Dóru-AI-Modell.
- `sessions/` — Chat-Sitzungen, ein Ordner mit Hash-Namen pro Projekt, der
  `index.json` und ein `.jsonl`-Transkript pro Sitzung enthält.
- `recent.json` — zuletzt verwendete Projekte (und macOS security-scoped
  Bookmarks).
- `session.json` — die beim Start wiederhergestellten offenen Projektfenster.
- `doru.log` und `doru.old.log` — Protokolle.

Ein importiertes GEDCOM-Projekt lebt in einem temporären Ordner, bis Sie es zum
ersten Mal speichern; davor kann es nicht als `.doru`-Datei gesichert werden. Ein
umbenanntes oder verschobenes Projekt erhält einen neuen Pfad, sodass seine alten
Chat-Sitzungen nicht mehr damit verknüpft sind und bei Bedarf separat gesichert
werden sollten.

## Sichern und Wiederherstellen

Um ein Projekt zu sichern, beenden Sie jeden Prozess, der hineinschreiben kann —
schließen Sie es in Dóru und beenden Sie alle MCP-Clients oder ACP-Agenten, die es
verwenden — und kopieren Sie dann die `.doru`-Datei und den `media/`-Ordner
daneben. Das ist alles. Wiederherstellen heißt, die `.doru`-Datei und den
`media/`-Ordner zurückzukopieren, während das Projekt geschlossen ist und keine
anderen Schreiber laufen.

Da das Projekt eine SQLite-Datenbank mit Rollback-Journal ist, kann ein Absturz ein
Journal daneben hinterlassen. Öffnen Sie das Projekt einmal in Dóru, damit SQLite
ein verbliebenes Journal wiederherstellen kann, und schließen Sie es dann vor dem
Kopieren oder Wiederherstellen. Wenn sich das Projekt nicht öffnen lässt,
verschieben Sie die beschädigte `.doru`-Datei und ein eventuell verbliebenes
Journal an einen anderen Ort, bevor Sie ein Backup wiederherstellen.

Vor Version 1.0 ändert sich das Projektschema ohne Migrationen: Eine von einem
anderen Build geschriebene `.doru`-Datei wird abgelehnt, statt aktualisiert zu
werden. Bewahren Sie Backups zusammen mit dem Build auf, der sie erstellt hat;
dasselbe gilt für den GEDCOM-Import, der Daten in das aktuelle Modell abbildet und
Felder verwerfen kann, die das Modell nicht darstellt.

## Synchronisierung zwischen Rechnern

Dóru hat keine eingebaute Sync-Engine — Projekte sind einfache Dateien, und sie
synchron zu halten ist Ihre Aufgabe: iCloud Drive, Dropbox, rclone, rsync, ein
USB-Stick, was Sie bevorzugen.

Eine Einschränkung: Die `.doru`-Datei ist eine SQLite-Datenbank, und ein
**offenes** Projekt live mit einem Dateisynchronisierungswerkzeug zu
synchronisieren kann die Datei in halb geschriebenem Zustand kopieren und
beschädigen. Die sichere Praxis ist: Schließen Sie das Projekt (oder die App) und
beenden Sie alle anderen Schreibprozesse, bevor Sie synchronisieren. Ein sauber
geschlossenes Projekt, in das niemand sonst schreibt, kann sicher kopiert werden.
Öffnen Sie das Projekt nach einem Absturz einmal in Dóru, damit SQLite ein
verbliebenes Journal zurückrollen kann, und schließen Sie es dann vor dem Kopieren.
Wenn sich das Projekt nicht öffnen lässt, verschieben Sie die beschädigte
`.doru`-Datei und ein eventuell verbliebenes Journal an einen anderen Ort, bevor
Sie ein Backup wiederherstellen.

Die `.doru`-Datei ist binär und ändert sich bei jedem Schreibvorgang, sodass eine
Versionsverwaltungshistorie binäre statt lesbarer Unterschiede enthalten wird;
committen Sie sie, während das Projekt geschlossen ist, und bedenken Sie, dass
Schemaänderungen zwischen Builds eine ältere Datei unlesbar machen können.
