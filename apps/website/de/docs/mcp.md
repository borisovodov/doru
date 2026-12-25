---
source-hash: ff90133e8c74
---

# MCP-Server und externe Agenten

Jeder MCP-Client — Claude Desktop, OpenCode, Cursor, Coding-Agenten — kann Ihren Stammbaum lesen und bearbeiten. Dóru liefert einen kleinen headless MCP-Server als einfachen Node-Einstieg; Ihr Client startet ihn mit der installierten Dóru-Binärdatei im Node-Modus, sodass weder eine separate Node.js-Installation noch ein Fenster oder Chromium-Prozess nötig ist.

## Server starten

Richten Sie den Client auf die installierte Binärdatei, den mitgelieferten Einstieg `mcp.js` und den absoluten Pfad zum Projekt und setzen Sie `ELECTRON_RUN_AS_NODE=1`, damit die Binärdatei als Node läuft statt die Desktop-App zu starten:

| Plattform | Ausführbare Datei | MCP-Einstieg |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

Der Projektpfad muss bereits existieren, es sei denn, Sie möchten an diesem Pfad ein neues leeres Projekt anlegen. Verwenden Sie vollständige Pfade, denn `doru` liegt nicht unbedingt in Ihrem `PATH`. Bei AppImage und Flatpak öffnen Sie Dóru nach Installation oder Update einmal: Der Desktop-Start legt den aktuellen eigenständigen MCP-Einstieg im Benutzerdatenverzeichnis aus der Tabelle ab.

Der Server ist **headless und zustandslos**: kein Fenster, kein Dock-Symbol, kein Browserprofil, keine Chat-Sitzungen. Er öffnet die `.doru`-Datei direkt, spricht JSON-RPC über stdio und beendet sich, wenn der Client trennt. Er kollidiert nie mit einem laufenden GUI-Profil. Standardausgabe trägt das Protokoll; Protokolle gehen auf Standardfehler. Kann ein Client den Server nicht starten, führen Sie den Befehl im Terminal aus:

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## Client-Konfiguration

Für Clients im klassischen `mcpServers`-Format (Claude Desktop, Cursor, …) verwenden Sie Binärdatei und Einstieg aus der Tabelle:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": [
        "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js",
        "/Users/you/FamilyHistory/family.doru"
      ],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```

Für OpenCode fügen Sie den Server unter `mcp.servers` hinzu und übergeben die Variable über `environment`:

```json
{
  "mcp": {
    "servers": {
      "doru": {
        "type": "local",
        "command": [
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\doru.exe",
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\resources\\app.asar\\out\\main\\mcp.js",
          "D:\\FamilyHistory\\family.doru"
        ],
        "environment": { "ELECTRON_RUN_AS_NODE": "1" },
        "protocol": "legacy"
      }
    }
  }
}
```

Unter Linux und Windows verwenden Sie die passende Binärdatei und den Einstieg aus der Tabelle oben. Unter Linux Flatpak starten Sie `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>`. Nur der stdio-Transport wird unterstützt; der Server stellt keine Ressourcen oder Prompts bereit.

## Werkzeuge

Der Server stellt dieselben Werkzeuge bereit wie der Chat in der App:

| Werkzeug           | Was es tut                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `query_persons`       | Sucht Personen nach Name, Geschlecht, Fakten und Daten mit Paging; liefert kompakte Zusammenfassungen      |
| `get_person`         | Liest eine Person mit Namen, Fakten und Familien                                                            |
| `get_stats`       | Liefert die Anzahl von Personen und Familien                                                                    |
| `add_person`       | Fügt eine eigenständige Person mit Namen und Geschlecht hinzu                                                                 |
| `update_person`    | Ändert das Geschlecht, bearbeitet oder fügt Namen hinzu oder löscht Namen                                                             |
| `add_relative`| Erstellt oder verknüpft ein Kind, einen Ehepartner, ein Elternteil oder ein Geschwister; wählt eine Familie, wenn es mehrere gibt                 |
| `get_family`       | Liest eine Familie mit Partnern, Kindern, Beziehungen und Fakten                                              |
| `update_family`    | Entfernt Partner oder Kinder oder ändert die Beziehungsart eines Kindes                                         |
| `add_fact`         | Fügt einer Person oder Familie ein Lebensereignis oder Attribut hinzu; akzeptiert freundlichen Datumstext                            |
| `update_fact`      | Bearbeitet einen bestehenden Fakt; weggelassene Felder behalten ihre Werte                                                    |
| `delete_fact`      | Löscht einen Fakt von seiner Person oder Familie                                                                    |

Werkzeugnamen bleiben unabhängig von der Oberflächensprache auf Englisch.
Werkzeugargumente werden vor der Ausführung validiert; viele Werkzeuge benötigen
exakte IDs aus einem vorherigen `query_persons`-, `get_person`- oder `get_family`-Ergebnis.
Der Umfang beschränkt sich auf Personen, Namen, Familien, Fakten und an Fakten angehängte Orte: Notizen,
Quellen, Zitate, Medien, Adressen, Archive und Aufgaben sind über
MCP-Werkzeuge nicht bearbeitbar.

## Paralleler Zugriff, Live-Neuladen und Rückgängig

Beliebig viele Clients können gleichzeitig auf dieselbe Datei zeigen, neben einem
geöffneten Dóru-Fenster. SQLite serialisiert Schreiber; ein Schreibvorgang wartet
kurz (bis zu 5 Sekunden), wenn ein anderer Schreiber beschäftigt ist, und schlägt
fehl, wenn die Datei länger beschäftigt bleibt. Ein geöffnetes Dóru-Fenster
überwacht die Projektdatei und lädt den Stammbaum neu, wenn ein externer Client
hineinschreibt.

Jeder Hilfsprozess hat seinen eigenen Rückgängig-Verlauf im Speicher, daher werden
Änderungen über externe MCP-Clients oder ACP-Agenten **nicht** durch
Rückgängig/Wiederholen des Desktop-Fensters wiederhergestellt; sie sind im
geöffneten Fenster durch Live-Neuladen sichtbar. Das Chat-Transkript wird von
externen Clients nicht aktualisiert.

## ACP-Agenten

Ein in **Einstellungen → KI-Anbieter** konfigurierter ACP-Agent nutzt denselben Mechanismus: Dóru startet diesen Node-MCP-Einstieg mit `ELECTRON_RUN_AS_NODE=1` und übergibt ihn an den Agenten, sodass der Agent den vollständigen Werkzeugsatz über MCP erhält. Die ACP-Konfiguration finden Sie unter [KI-Anbieter und Modelle](ai-providers.md).
