---
source-hash: b0a5b0c0cfbd
---

# Fehlerbehebung

## Projekte und Dateien

- **Ein `.doru`-Projekt aus einem älteren Build lässt sich nicht öffnen** — vor
  1.0 ändert sich das Projektschema ohne Migrationen, daher werden von einem
  anderen Build geschriebene Dateien nicht verstanden. Öffnen Sie das Projekt in
  dem Build, der es erstellt hat, oder stellen Sie ein mit dem aktuellen Build
  erstelltes Backup wieder her. Der Grund wird im Fehlerdialog angezeigt und ins
  Protokoll geschrieben.
- **Ein Projekt lässt sich nach einem Absturz nicht öffnen** — verschieben Sie die
  beschädigte `.doru`-Datei und ein eventuell verbliebenes Journal
  (`*.doru-journal`) an einen anderen Ort und stellen Sie ein Backup wieder her.
  Das Öffnen des Projekts einmal in Dóru lässt SQLite ein harmloses verbliebenes
  Journal zurückrollen. Siehe [Daten, Datenschutz und Backups](data-backups.md).
- **Zuletzt verwendetes Projekt ist verschwunden** — ein Eintrag für zuletzt
  verwendete Projekte, dessen Datei nicht mehr lesbar ist, wird still entfernt;
  wenn das Öffnen über die Dateiauswahl fehlschlägt, wird der Fehlerdialog
  angezeigt. Prüfen Sie, ob die Datei noch existiert und lesbar ist.
- **Eine GEDCOM-Datei öffnet sich nicht** — öffnen Sie sie aus dem Dateimanager
  oder mit einem Link `doru://open?path=…`. Nur `.doru`-, `.ged`- und `.gdz`-Dateien
  werden direkt geöffnet; andere Erweiterungen werden ignoriert.

## KI-Anbieter und Chat

- **„Der KI-Anbieter ist nicht eingerichtet. Öffnen Sie die Einstellungen, um ihn
  einzurichten.“** — öffnen Sie die Einstellungen (Zahnradsymbol in der
  Aktivitätsleiste) und wählen Sie einen Anbieter. Drücken Sie für Dóru AI
  **Herunterladen**; starten Sie für Ollama oder LM Studio den lokalen Server,
  rufen Sie Modelle ab und wählen Sie ein Modell; geben Sie für einen
  benutzerdefinierten Endpunkt die Basis-URL (und bei Bedarf den Schlüssel) ein;
  geben Sie für ACP den Agent-Befehl ein.
- **Dóru AI lässt sich nicht herunterladen** — prüfen Sie die Verbindung und
  freien Speicherplatz (das Modell ist etwa 6 GB groß). Der Download wird dort
  fortgesetzt, wo er aufgehört hat. Auf einem Computer mit weniger als 16 GB RAM
  ist die Schaltfläche Herunterladen deaktiviert. Wenn die fertige Datei ihre
  Integritätsprüfung nicht besteht, versuchen Sie den Download erneut; verwenden
  Sie **Modell entfernen**, um eine defekte Kopie zu löschen.
- **„Dóru AI ist noch nicht heruntergeladen“** — laden Sie das Modell in den
  Einstellungen herunter oder wählen Sie einen anderen Anbieter.
- **Ollama- oder LM-Studio-Verbindung schlägt fehl** — wählen Sie das Preset und
  prüfen Sie, ob der lokale Server unter seiner Standardadresse läuft
  (`http://localhost:11434/v1` für Ollama, `http://localhost:1234/v1` für LM
  Studio). Drücken Sie **Modelle vom Anbieter abrufen**; kein API-Schlüssel ist
  nötig.
- **Der Anbieter lehnt den API-Schlüssel, das Modell oder die Adresse ab** —
  prüfen Sie Schlüssel, Modellname und Basis-URL in den Einstellungen; verwenden
  Sie **Verbindung testen**, um die Konfiguration zu prüfen.
- **Ein ACP-Agent startet nicht oder antwortet nicht** — prüfen Sie den
  **Agent-Befehl** und die **Argumente** in den Einstellungen. Der Befehl muss
  ausführbar sein, und der Handshake muss innerhalb einer Minute abgeschlossen
  sein. Fehler werden im Chat angezeigt und ins Protokoll geschrieben.
- **Der Agent hat etwas geändert, das ich nicht wollte** — machen Sie es mit `⌘Z`
  / `Ctrl+Z` für Anbieter des Chats in der App rückgängig. Änderungen von
  ACP-Agenten und externen MCP-Clients können nicht vom Fenster aus rückgängig
  gemacht werden; siehe [MCP-Server und externe Agenten](mcp.md).

## Einstellungen und Themes

- **`settings.json` wurde zurückgesetzt** — ein Syntaxfehler oder ein unbekannter
  Schlüssel führt dazu, dass Dóru die Datei durch die leere Vorlage ersetzt und
  eine Warnung protokolliert. Legen Sie Ihre Einstellungen neu an; verwenden Sie das
  Schema unter `https://doru.family/settings.json` zur Validierung. Siehe
  [Konfigurationsdateien](configuration.md).
- **Mein Theme ist verschwunden oder wird nicht angewendet** — prüfen Sie, dass die
  Datei reines JSON (keine Kommentare) ist, zum Theme-Schema passt und die
  Erweiterung `.json` hat. Ungültige Theme-Dateien werden übersprungen und
  protokolliert; prüfen Sie das Protokoll mit **Protokolldatei öffnen** in den
  Einstellungen. Siehe [Themes](themes.md).

## Medien

- **Das Hinzufügen eines Fotos bewirkt nichts** — Dóru akzeptiert von Ihrem
  Computer nur JPEG- und AVIF-Bilder bis 100 MB und 100 Megapixel; animierte
  AVIF-Dateien werden abgelehnt. Nicht unterstützte Dateien werden protokolliert
  und übersprungen.
- **Das Hinzufügen von Medien von einem Link schlägt fehl** — verwenden Sie einen
  direkten `http(s)`-Link zu einem JPEG- oder AVIF-Bild. Fehlgeschlagene Downloads
  und nicht unterstützte Inhalte werden mit einem Fehler abgelehnt.
- **Ein Foto fehlt im Projektordner** — Mediendateien liegen in `media/` neben der
  `.doru`-Datei. Stellen Sie sie aus einem Backup wieder her; ein Mediendatensatz,
  dessen Datei fehlt, zeigt einen Platzhalter an.
- **Rückgängig hat eine gelöschte Fotodatei nicht wiederhergestellt** — Rückgängig
  stellt den Datenbankdatensatz wieder her, aber eine gelöschte lokale Dateikopie
  wird nicht wiederhergestellt. Stellen Sie sie aus einem Backup wieder her.

## Protokolle und ein Problem melden

Öffnen Sie das Protokoll über **Einstellungen → Diagnose → Protokolldatei öffnen**. Das Protokoll liegt unter `doru.log` im Datenverzeichnis der App, rotiert bei 5 MB zu `doru.old.log` und verwendet standardmäßig die Ausführlichkeit `warn`; setzen Sie `DORU_LOG_LEVEL=trace|debug|info|warn|error`, um mehr Details zu erhalten.

Wenn ein externes Werkzeug fehlschlägt (zum Beispiel ein ACP-Agent, der nicht startet oder nicht antwortet), enthält das Protokoll auch bei der Standardstufe ein begrenztes Endstück seiner Diagnoseausgabe; `DORU_LOG_LEVEL=debug` zeichnet den vollständigen stderr-Strom auf. MCP-Server-Diagnose geht für externe Clients auf den Standardfehler, und ein aus dem Chat gestarteter Helfer hängt Warnungen und Fehler ebenfalls an `doru.log` an. Protokolle können Dateipfade und Werkzeugausgaben enthalten; prüfen Sie sie vor dem Teilen.

Wenn das Problem fortbesteht, melden Sie es mit den Schritten zur Reproduktion, der
App-Version aus **Einstellungen → Über** und den relevanten Protokollzeilen unter
[github.com/borisovodov/doru/issues](https://github.com/borisovodov/doru/issues).
