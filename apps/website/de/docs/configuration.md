---
source-hash: 58829220a2c5
---

# Konfigurationsdateien

## Datenverzeichnis

Dóru speichert seine globalen Dateien im Datenverzeichnis der App:

| Plattform              | Pfad                                                          |
| ---------------------- | ------------------------------------------------------------- |
| macOS                  | `~/Library/Application Support/Doru`                          |
| Linux                  | `~/.config/Doru`                                              |
| Windows                | `%APPDATA%\Doru`                                              |
| Linux (Flatpak)        | `~/.var/app/org.doru.doru/config/Doru`                        |

Setzen Sie `DORU_USER_DATA`, um ein anderes Datenverzeichnis zu verwenden. Es ist nützlich für isolierte Profile und Tests.

Das Verzeichnis enthält `settings.json`, `secrets.json`, `themes/`, `models/`,
`sessions/`, `recent.json`, `session.json` und die Protokolle. Was jede Datei
enthält und was zu kopieren ist, finden Sie unter
[Daten, Datenschutz und Backups](data-backups.md).

## settings.json

`settings.json` wird beim ersten Start nur mit einer `$schema`-Referenz angelegt.
Standardwerte liegen in der App; die Datei zeichnet nur ausdrückliche
Überschreibungen auf, sodass neue Standardwerte mit App-Updates kommen. In den
Einstellungen vorgenommene Änderungen werden hierher geschrieben, und
Handbearbeitungen werden live übernommen, während die App läuft.

Die Datei ist JSONC — Kommentare und nachgestellte Kommas sind erlaubt — und das
veröffentlichte Schema unter `https://doru.family/settings.json` bietet
Autovervollständigung in Editoren mit JSON-Schema-Unterstützung. Die Datei wird
streng validiert: Wenn sie nicht geparst werden kann oder einen unbekannten
Schlüssel enthält, wird sie durch die leere Vorlage ersetzt und eine Warnung ins
Protokoll geschrieben.

| Feld                           | Typ      | Bedeutung                                                                                          |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------------------ |
| `$schema`                      | string   | Referenz auf das veröffentlichte Schema.                                                               |
| `theme`                        | string   | Theme-ID (der Dateiname ohne `.json`). Standard ist `doru`.                                    |
| `ai.provider`                  | string   | ID des aktiven Anbieters: `doru`, `ollama`, `lmstudio`, `custom` oder `acp`. Standard ist `doru`; unbekannte IDs fallen auf `doru` zurück. |
| `ai.providers.<id>.baseUrl`    | string   | API-Basis-URL für diesen Anbieter. Lassen Sie es weg, um den Voreinstellungswert zu verwenden; für `acp` ignoriert.            |
| `ai.providers.<id>.model`      | string   | Modellname für diesen Anbieter. Lassen Sie es weg, um den Voreinstellungswert zu verwenden; für `acp` ignoriert.              |
| `ai.providers.<id>.reasoning`  | string   | Reasoning-Stufe: `none`, `minimal`, `low`, `medium`, `high`, `xhigh` oder `max`. Für den Anbieterstandard weglassen; für `acp` ignoriert. |
| `ai.providers.<id>.command`    | string   | Nur für `acp`: die zu startende Agent-Binärdatei.                                                       |
| `ai.providers.<id>.args`       | string[] | Nur für `acp`: Argumente für den Agent-Befehl.                                                |

Jeder Anbieter hat seinen eigenen Eintrag unter `ai.providers`; nur der Eintrag
des aktiven Anbieters wird verwendet, und die anderen werden wiederhergestellt,
wenn Sie zurückwechseln. Schreiben Sie keine leeren Zeichenketten für `baseUrl`
oder `model` — lassen Sie den Schlüssel weg, um auf den Voreinstellungswert
zurückzufallen; ein ausdrücklich leerer Wert bleibt erhalten und lässt den
Anbieter unkonfiguriert.

Beispiel:

```jsonc
{
  "$schema": "https://doru.family/settings.json",
  "theme": "doru",
  "ai": {
    "provider": "doru",
    "providers": {
      "ollama": { "model": "llama3.2" },
      "custom": { "baseUrl": "https://example.com/v1", "model": "my-model", "reasoning": "medium" },
      "acp": { "command": "my-acp-agent", "args": ["--stdio"] }
    }
  }
}
```

## secrets.json

API-Schlüssel werden separat in `secrets.json` im Datenverzeichnis mit Modus
`0600` gespeichert:

```json
{ "apiKeys": { "custom": "sk-…" } }
```

Die Datei ist reines JSON und ist nicht verschlüsselt oder im OS-Schlüsselbund
gespeichert. Schlüssel werden nach Anbieter-ID benannt, nie in `settings.json`
geschrieben und nach dem Speichern nie wieder von der App angezeigt. Das Löschen
des letzten Schlüssels entfernt die Datei.

## Protokolle und Umgebung

Die App hängt Diagnosedaten an `doru.log` im Datenverzeichnis an. Die Datei wird
bei 5 MB rotiert; die vorherige Datei bleibt als `doru.old.log` erhalten. Die
Standardausführlichkeit ist `warn` (Entwicklungsbuilds protokollieren auf
`debug`); setzen Sie `DORU_LOG_LEVEL=trace|debug|info|warn|error`, um sie zu
überschreiben. Warnungen zur Schema-Validierung von Einstellungen und Themes werden
hier protokolliert. **Protokolldatei öffnen** in den Einstellungen legt die Datei
bei Bedarf an, wenn noch nichts protokolliert wurde.

Bei der Standardstufe enthalten Fehler externer Werkzeuge (etwa eines ACP-Agenten, der nicht startet oder nicht antwortet) begrenzte Endstücke ihrer Diagnoseausgabe im Protokoll. `DORU_LOG_LEVEL=debug` zeichnet zusätzlich den vollständigen zeilenweisen stderr-Strom von ACP-Agenten auf. Der MCP-Server läuft als eigener Node-Prozess: Clients, die ihn starten, lesen seine Diagnose vom Standardfehler, während der aus dem Chat über einen ACP-Agenten gestartete Helfer seine Warnungen und Fehler ebenfalls an `doru.log` anhängt (über `DORU_LOG_FILE`). Das Protokoll kann Dateipfade und Werkzeugausgaben enthalten; prüfen Sie es vor dem Teilen.
