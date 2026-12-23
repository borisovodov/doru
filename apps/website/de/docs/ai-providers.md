---
source-hash: 49dce4f19334
---

# KI-Anbieter und Modelle

Der KI-Anbieter wird in **Einstellungen → KI-Anbieter** konfiguriert (Zahnradsymbol
in der Aktivitätsleiste oder `⌘,` / `Ctrl+,`). Dóru unterstützt fünf Anbieter:
**Dóru AI**, **Ollama**, **LM Studio**, **Benutzerdefiniert (OpenAI-kompatibel)**
und **ACP-Agent**. Jeder Anbieter behält seine eigene gespeicherte Konfiguration
(Modell, Basis-URL, Reasoning, Schlüssel oder ACP-Befehl), sodass beim Wechseln
der Anbieter die vorherige Einrichtung wiederhergestellt wird. Ein Hinweis
erscheint, wenn der aktive Anbieter noch nicht konfiguriert ist.

## Dóru AI

**Dóru AI** ist der Standardanbieter bei einer Neuinstallation. Er läuft
vollständig auf Ihrem Computer, ohne Konto und ohne Internetverbindung, nachdem
das Modell heruntergeladen wurde.

- Das Modell ist Qwen3.5-9B (Q4_K_M GGUF, etwa 6 GB, Apache-2.0 — siehe
  [Modellkarte](https://huggingface.co/Qwen/Qwen3.5-9B)). Es wird im
  Datenverzeichnis der App unter `models/` gespeichert.
- Dóru AI benötigt mindestens 16 GB RAM. Auf einem Rechner darunter ist die
  Schaltfläche **Herunterladen** deaktiviert und ein Hinweis erklärt warum.
- Drücken Sie einmal **Herunterladen**, um das Modell zu holen. Der Download zeigt
  Fortschritt und kann abgebrochen werden; beim erneuten Starten wird er dort
  fortgesetzt, wo er aufgehört hat. Die fertige Datei wird gegen ihre festgelegte
  Größe und ihren SHA-256-Hash geprüft.
- Wenn das Modell installiert ist, bietet der Abschnitt **Modell entfernen** an;
  wenn ein aktualisiertes Modell verfügbar ist, bietet er **Aktualisieren** an.
- Dóru betreibt eine mitgelieferte lokale Engine, die nur auf `127.0.0.1` lauscht,
  und schaltet den Denkmodus des Modells fest aus. Das Modell wird bei der ersten
  Nutzung neu geladen.

## Ollama und LM Studio

Diese Anbieter sprechen mit einem lokalen Server, den Sie selbst betreiben. Kein
API-Schlüssel ist nötig.

| Anbieter  | Standard-Basis-URL               |
| --------- | -------------------------------- |
| Ollama    | `http://localhost:11434/v1`      |
| LM Studio | `http://localhost:1234/v1`       |

Öffnen Sie zuerst den Server und wählen Sie dann den Anbieter. Die Modellliste
wird vom Anbieter abgerufen; drücken Sie **Modelle vom Anbieter abrufen**, wenn
sie noch nicht geladen wurde. Wählen Sie ein **Modell** aus der Auswahlliste.
Wenn ein gespeichertes Modell nicht mehr in der abgerufenen Liste steht, wird es
durch das erste verfügbare Modell ersetzt; ein fehlgeschlagener Abruf behält das
gespeicherte Modell.

## Benutzerdefiniert (OpenAI-kompatibel)

Für jeden OpenAI-kompatiblen Endpunkt:

1. Geben Sie seine **Basis-URL** ein.
2. Fügen Sie optional einen **API-Schlüssel** ein und drücken Sie **Schlüssel
   speichern**. Ein gespeicherter Schlüssel wird als **Auf diesem Computer
   gespeichert** angezeigt; **Schlüssel löschen** entfernt ihn.
3. Drücken Sie **Modelle vom Anbieter abrufen** und wählen Sie ein **Modell**.
4. Wenn ein Modell gewählt ist, setzen Sie **Reasoning**, falls das Modell es
   unterstützt, und verwenden Sie **Verbindung testen**, um den Endpunkt zu
   prüfen.

## ACP-Agent

Ein **ACP-Agent** spricht das Agent Client Protocol. Wählen Sie den Anbieter,
geben Sie den **Agent-Befehl** und optional **Argumente** ein (durch Leerzeichen
getrennt; sie werden an Leerzeichen aufgeteilt, daher bearbeiten Sie `settings.json`
direkt, wenn ein Argument selbst Leerzeichen enthält). Für ACP gibt es kein
Modell, keine Basis-URL, keinen API-Schlüssel, kein Reasoning und keinen
Verbindungstest.

Dóru startet den Agenten mit dem Projektordner als Arbeitsverzeichnis und übergibt
ihm den Stammbaum über Dórus eigenen MCP-Server. Berechtigungsanfragen des Agenten
werden automatisch erlaubt. **Stopp** beendet den Agentenprozess. Fehler wie ein
fehlender Befehl, ein Handshake-Timeout oder eine geschlossene Verbindung werden im
Chat angezeigt; prüfen Sie Befehl und Argumente in den Einstellungen. ACP-Änderungen
laufen in einem separaten Hilfsprozess und lassen sich nicht vom Desktop-Fenster
aus rückgängig machen.

## Modelle, Reasoning und Schlüssel

- **Reasoning** erscheint, sobald ein Modell gewählt ist. Optionen sind Standard,
  Kein, Minimal, Niedrig, Mittel, Hoch, Sehr hoch und Maximum; nur vom Modell
  unterstützte Stufen werden angewendet, und eine nicht unterstützte gespeicherte
  Stufe fällt auf den Anbieterstandard zurück. ACP hat keine
  Reasoning-Steuerung.
- **Verbindung testen** sendet eine winzige Anfrage an den Anbieter und zeigt
  **Verbunden** oder den Fehler.
- API-Schlüssel erscheinen nie in `settings.json`. Sie werden in `secrets.json` im
  Datenverzeichnis der App mit Modus `0600` als reines JSON gespeichert (nicht
  verschlüsselt, nicht im OS-Schlüsselbund), benannt nach der Anbieter-ID. Das
  Löschen des letzten Schlüssels entfernt die Datei. Der Schlüssel wird nach dem
  Speichern nie wieder angezeigt.
- Das zugrunde liegende Dateiformat und alle Felder sind in
  [Konfigurationsdateien](configuration.md) dokumentiert.
