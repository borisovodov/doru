---
source-hash: 936ca61bd37b
---

# KI-Chat

Der KI-Chat in der App, **Agent-Chat**, ermöglicht einem Assistenten, Ihren
Stammbaum über eingebaute Werkzeuge zu lesen und zu bearbeiten. Er funktioniert
mit jedem konfigurierten KI-Anbieter; siehe [KI-Anbieter und Modelle](ai-providers.md).

## Chat-Panel öffnen

Das Panel **Agent-Chat** befindet sich auf der rechten Seite des Fensters.
Schalten Sie es mit der Schaltfläche in der Titelleiste, **Ansicht → Chat mit dem
KI-Agenten umschalten** oder `⌘⌥B` (`Ctrl+Alt+B` unter Linux und Windows) um.
Ziehen Sie seinen linken Trenner, um die Größe zu ändern. Das Panel gilt für das
gesamte Fenster: Es bleibt gleich, wenn Sie Tabs wechseln. Es ist standardmäßig
geöffnet, und sein geöffneter Zustand wird zwischen Starts nicht gemerkt.

Wenn noch kein KI-Anbieter konfiguriert ist und Dóru AI ausgewählt ist, bietet das Panel **Dóru AI herunterladen** für das lokale Modell und darunter **Einstellungen öffnen**. Während des Downloads werden an dieser Stelle Fortschritt und Abbrechen angezeigt; nach einem Abbruch erscheinen beide Optionen wieder. Nach der Installation öffnet sich der Chat. Ist ein anderer, noch nicht konfigurierter Anbieter ausgewählt, zeigt das Panel nur **Einstellungen öffnen**.

## Chat-Sitzungen

Der Kopf des Panels verwaltet pro Projekt gespeicherte Unterhaltungen:

- Die Auswahl **Chat-Sitzung** listet gespeicherte Sitzungen auf; **Neuer Chat**
  erstellt eine, und **Chat löschen** entfernt die aktive Sitzung sofort ohne
  Bestätigung. Diese Steuerelemente sind deaktiviert, während eine Antwort läuft.
- Eine neue Sitzung heißt **Unbenannter Chat**. Nach der ersten Nachricht erhält
  sie einen Titel aus der ersten Benutzernachricht, gekürzt auf höchstens 60
  Zeichen. Es gibt keine Umbenennungsaktion.
- Sitzungen werden im Datenverzeichnis der App gespeichert, nicht in der
  `.doru`-Datei; siehe [Konfigurationsdateien](configuration.md). Ein noch nicht
  gespeicherter GEDCOM-Import verwendet einen temporären Projektschlüssel, sodass
  seine Sitzungen auch nach dem Speichern getrennt bleiben.

## Nachrichten und Antworten

- Tippen Sie im Nachrichtenfeld und drücken Sie `Enter`, um zu senden;
  `Shift+Enter` fügt eine neue Zeile ein.
- Während eine Antwort gestreamt wird, wird aus der Schaltfläche **Senden** die
  Schaltfläche **Stopp**, und ein Denk-Indikator erscheint. **Stopp** bricht den
  Lauf ab, entfernt den laufenden Austausch und legt Ihren Text zur Bearbeitung
  zurück in die Eingabe. Ein abgebrochener Austausch wird nicht gespeichert.
  Werkzeugänderungen, die bereits ausgeführt wurden, bleiben angewendet: Mit
  Dóru AI, Ollama, LM Studio oder einem benutzerdefinierten OpenAI-kompatiblen
  Anbieter können sie im Fenster rückgängig gemacht werden, während Änderungen
  eines ACP-Agenten nicht vom Fenster aus rückgängig gemacht werden können.
- Antworten geben Markdown wieder (Überschriften, Listen, Tabellen, Aufgabenlisten,
  Codeblöcke). Rohes HTML wird nicht dargestellt und Bilder werden nicht geladen.
  Links öffnen sich in Ihrem Browser, und nur `http:`/`https:`-Links sind erlaubt.
- Werkzeugaktivität erscheint unter der Antwort als Schritte **Werkzeug: Name** mit
  einem gekürzten Ergebnis (etwa 400 Zeichen) oder einer Fehlermeldung.
- Jede Antwort mit Text oder Fehler hat eine Schaltfläche **Antwort kopieren**, die
  ihr rohes Markdown in die Zwischenablage kopiert.
- Pro Fenster läuft jeweils eine Antwort. Fehler werden in der Antwort als Alert
  angezeigt und im Sitzungstranskript gespeichert.

## Was der Agent ändern kann

Der Chat und externe MCP-Clients teilen sich einen Werkzeugsatz:

- `query_persons`, `get_person`, `get_stats` lesen Personen und Familien.
- `add_person` und `update_person` fügen eine Person hinzu oder bearbeiten
  Geschlecht und Namen.
- `add_relative` erstellt oder verknüpft ein Kind, einen Ehepartner, ein
  Elternteil oder ein Geschwister.
- `get_family` und `update_family` lesen eine Familie und entfernen Partner oder
  Kinder oder ändern die Beziehungsarten von Kindern.
- `add_fact`, `update_fact` und `delete_fact` fügen Fakten und Ereignisse an einer
  Person oder Familie hinzu, bearbeiten und löschen sie.

Die Werkzeuge decken nur Personen, Namen, Familien, Fakten und die an Fakten angehängten Orte ab. Sie können keine
Quellen, Notizen, Zitate, Medien, Adressen, Archive oder Aufgaben bearbeiten.
Der Agent sieht Ihren geöffneten Tab oder die fokussierte Person nicht
automatisch; er schlägt Dinge mit seinen Werkzeugen nach. Werkzeugargumente werden
vor der Ausführung geprüft, aber es gibt keine Bestätigungs- oder
Berechtigungsabfragen — Änderungen geschehen sofort.

## Rückgängig und Verlauf

Änderungen des Chats in der App mit Dóru AI, Ollama, LM Studio oder einem
benutzerdefinierten OpenAI-kompatiblen Anbieter laufen im eigenen Verlauf des
Fensters und können mit **Rückgängig** rückgängig gemacht werden. Änderungen über
einen **ACP-Agenten** laufen in einem separaten Hilfsprozess und können nicht vom
Fenster aus rückgängig gemacht werden; siehe
[MCP-Server und externe Agenten](mcp.md). Der Rückgängig-Verlauf liegt im
Speicher und geht verloren, wenn das Projekt geschlossen oder die App neu gestartet
wird. Das Chat-Transkript ist die einzige Aufzeichnung dessen, was der Agent getan
hat — es gibt kein separates Audit-Protokoll.

## Beispiel-Prompts

- *„Finde alle, die vor 1850 geboren wurden.“*
- *„Füge Iwan Petrow ein Kind namens Alexey hinzu, geboren um 1923.“*
- *„Entferne den zusätzlichen Namen Anja von Anna Kowaljowa.“*
- *„Markiere Pjotr Petrow als adoptiertes Kind in Iwans Familie.“*
