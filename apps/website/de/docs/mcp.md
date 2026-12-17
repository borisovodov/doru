---
source-hash: 6de3c8772b39
---

# MCP-Server und externe Agenten

Jeder MCP-Client — Claude Desktop, Cursor, Coding-Agenten — kann Ihren Stammbaum
lesen und bearbeiten. Dieselbe Electron-Binärdatei läuft als headless MCP-Server
über stdio.

## Server starten

Führen Sie Dóru mit `--mcp-server` und dem absoluten Pfad zum Projekt aus:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Der Pfad muss bereits existieren, es sei denn, Sie möchten ein neues leeres
Projekt an diesem Pfad anlegen. Verwenden Sie den vollständigen Pfad zur
installierten Binärdatei, denn `doru` liegt nicht unbedingt in Ihrem `PATH`:

| Plattform           | Befehl                                                                 |
| ------------------- | ---------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux (AppImage)    | `~/Applications/Doru.AppImage --mcp-server /path/family.doru`          |
| Linux (Flatpak)     | `flatpak run org.doru.doru --mcp-server /path/family.doru`             |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

Der Server ist **headless und zustandslos**: kein Fenster, kein Dock-Symbol, keine
Chat-Sitzungen. Er öffnet die `.doru`-Datei direkt, spricht JSON-RPC über stdio und
beendet sich, wenn der Client die Verbindung trennt. Er verwendet ein temporäres
Benutzerdatenprofil, das bei sauberem Beenden entfernt wird (es sei denn,
`DORU_USER_DATA` ist gesetzt), sodass er nie mit einem laufenden GUI-Profil
kollidiert. Standardausgabe trägt das Protokoll; Protokolle gehen auf
Standardfehler. Wenn ein Client den Server nicht starten kann, führen Sie den
Befehl in einem Terminal aus, um den Fehler zu sehen.

## Client-Konfiguration

Richten Sie Ihren MCP-Client auf die Binärdatei und den Projektpfad:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

Unter Linux und Windows verwenden Sie den passenden Befehl aus der Tabelle oben
für `"command"`. Nur der stdio-Transport wird unterstützt; der Server stellt keine
Ressourcen oder Prompts bereit.

## Werkzeuge

Der Server stellt dieselben Werkzeuge bereit wie der Chat in der App:

| Werkzeug           | Was es tut                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `tree_query`       | Sucht Personen nach Name, Geschlecht, Fakten und Daten mit Paging; liefert kompakte Zusammenfassungen      |
| `tree_get`         | Liest eine Person mit Namen, Fakten und Familien                                                            |
| `tree_stats`       | Liefert die Anzahl von Personen und Familien                                                                    |
| `person_add`       | Fügt eine eigenständige Person mit Namen und Geschlecht hinzu                                                                 |
| `person_update`    | Ändert das Geschlecht, bearbeitet oder fügt Namen hinzu oder löscht Namen                                                             |
| `tree_add_relative`| Erstellt oder verknüpft ein Kind, einen Ehepartner, ein Elternteil oder ein Geschwister; wählt eine Familie, wenn es mehrere gibt                 |
| `family_get`       | Liest eine Familie mit Partnern, Kindern, Beziehungen und Fakten                                              |
| `family_update`    | Entfernt Partner oder Kinder oder ändert die Beziehungsart eines Kindes                                         |
| `fact_add`         | Fügt einer Person oder Familie ein Lebensereignis oder Attribut hinzu; akzeptiert freundlichen Datumstext                            |
| `fact_update`      | Bearbeitet einen bestehenden Fakt; weggelassene Felder behalten ihre Werte                                                    |
| `fact_delete`      | Löscht einen Fakt von seiner Person oder Familie                                                                    |

Werkzeugnamen bleiben unabhängig von der Oberflächensprache auf Englisch.
Werkzeugargumente werden vor der Ausführung validiert; viele Werkzeuge benötigen
exakte IDs aus einem vorherigen `tree_query`-, `tree_get`- oder `family_get`-Ergebnis.
Der Umfang beschränkt sich auf Personen, Namen, Familien und Fakten: Notizen,
Quellen, Zitate, Medien, Orte, Adressen, Archive und Aufgaben sind über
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

Ein in **Einstellungen → KI-Anbieter** konfigurierter ACP-Agent nutzt denselben
Mechanismus: Dóru startet diesen `--mcp-server`-Helfer und übergibt ihn an den
Agenten, sodass der Agent den vollständigen Werkzeugsatz über MCP erhält. Die
ACP-Konfiguration finden Sie unter [KI-Anbieter und Modelle](ai-providers.md).
