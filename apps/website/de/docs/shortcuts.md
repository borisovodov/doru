---
source-hash: 2940599328bc
---

# Tastenkürzel

Dóru folgt den üblichen Editor-Konventionen: Unter macOS verwenden Tastenkürzel
⌘, unter Linux und Windows Ctrl; Shift und Alt/Option (⌥) sind überall gleich.
Tastenkombinationen (mit ⌘/Ctrl/Alt) funktionieren überall, auch in Textfeldern
und der Chat-Eingabe; normales Tippen löst niemals ein Tastenkürzel aus.

## Projekte

| Aktion                    | macOS   | Linux / Windows   |
| ------------------------- | ------- | ----------------- |
| Neues Projekt…            | `⌘N`    | `Ctrl+N`          |
| Neues Fenster             | `⌘⇧N`   | `Ctrl+Shift+N`    |
| Projekt öffnen…           | `⌘O`    | `Ctrl+O`          |
| Speichern (ungespeicherter Import) | `⌘S` | `Ctrl+S`       |
| Einstellungen öffnen      | `⌘,`    | `Ctrl+,`          |

## Navigation

| Aktion           | macOS   | Linux / Windows |
| ---------------- | ------- | --------------- |
| Zurück           | `⌘[`    | `Alt+←`         |
| Vorwärts         | `⌘]`    | `Alt+→`         |
| Chat mit dem KI-Agenten umschalten | `⌘⌥B`  | `Ctrl+Alt+B`    |

Zurück und Vorwärts bewegen sich durch den Navigationsverlauf des Fensters: den
aktiven Tab plus, beim Stammbaum-Tab, die Person im Fokus.

## Tabs

| Aktion              | macOS      | Linux / Windows         |
| ------------------- | ---------- | ----------------------- |
| Tab schließen       | `⌘W`       | `Ctrl+W`                |
| Nächster Tab        | `⌘⇧]` / `Ctrl+Tab` | `Ctrl+Tab` / `⌘⇧]` |
| Vorheriger Tab      | `⌘⇧[` / `Ctrl+Shift+Tab` | `Ctrl+Shift+Tab` / `⌘⇧[` |
| Zu Tab 1–9 wechseln | `⌘1`…`⌘9`  | `Ctrl+1`…`Ctrl+9`       |

Die Kürzel für nächsten und vorherigen Tab funktionieren auf jeder Plattform:
Sowohl das Paar `Ctrl+Tab` als auch das Paar `⌘⇧]` / `⌘⇧[` werden akzeptiert.
Das Wechseln von Tabs läuft an den Enden um. `⌘9` (`Ctrl+9`) springt zum letzten
Tab, selbst wenn weniger als neun Tabs geöffnet sind; eine Nummer hinter dem
letzten Tab landet ebenfalls auf dem letzten Tab.

## Bearbeiten

| Aktion      | macOS   | Linux / Windows |
| ----------- | ------- | --------------- |
| Rückgängig  | `⌘Z`    | `Ctrl+Z`        |
| Wiederholen | `⌘⇧Z`   | `Ctrl+Shift+Z`  |

Jede im Fenster vorgenommene Stammbaumänderung — einschließlich Bearbeitungen durch
den Chat in der App mit einem lokalen oder OpenAI-kompatiblen Anbieter — ist ein
rückgängig machbarer Schritt. Der Import einer GEDCOM-Datei und das Erstellen
eines Projekts können nicht rückgängig gemacht werden, und das Speichern eines
ungespeicherten Imports setzt den Verlauf zurück. Änderungen durch einen
ACP-Agenten-Chat oder einen
externen MCP-Client laufen in einem separaten Hilfsprozess und werden nicht durch
Rückgängig/Wiederholen des Fensters wiederhergestellt. Der Rückgängig-Verlauf liegt
im Speicher und geht verloren, wenn das Projekt geschlossen oder die App neu
gestartet wird.

## Leinwand und Menüs

- Auf der Leinwand wählt `Enter` oder `Space` eine fokussierte Karte oder
  Familienlinie aus, und `Escape` hebt die Auswahl auf. In einer Entwurfskarte
  startet `Enter` oder `Space` die Bearbeitung und `Escape` bricht sie ab.
- Menüs unterstützen die Pfeiltasten, `Home`/`End`, `Enter`/`Space`, `ArrowRight`
  zum Öffnen eines Untermenüs und `ArrowLeft`/`Escape` zum Schließen.
- Kalender-Popovers schließen mit `Escape`; das Kalendersystem-Menü unterstützt
  Pfeilnavigation.
- Das Ziehen von Tabs wird mit `Escape` abgebrochen.

## Beim Tippen

- **Chat**: `Enter` sendet die Nachricht; `Shift+Enter` fügt eine neue Zeile ein.
- **Notizen**: Drücken Sie **Notiz hinzufügen**, um eine Notiz hinzuzufügen;
  `Enter` im Notizfeld sendet sie nicht ab.

## Standard-Menüpunkte

Unter macOS liefern die nativen Menüs **Datei**, **Bearbeiten**, **Ansicht**, **App**
und **Fenster** die plattformüblichen Punkte und Tastenkombinationen für
Bearbeitungs-, Fenster- und App-Aktionen (Kopieren, Ausschneiden, Einfügen, Alles
auswählen, Zoom, Vollbild, Neu laden, Entwicklerwerkzeuge, Minimieren, Fenster
schließen, Beenden). Unter Linux und Windows erscheinen dieselben Befehle in der
Schaltfläche **Menü** im Fenster; Kopieren, Ausschneiden, Einfügen und Alles
auswählen funktionieren außerdem über die üblichen Tastenkürzel zum Bearbeiten von
Text, während die Fenster selbst mit den Fenstersteuerelementen des Betriebssystems
geschlossen werden.

Die leere Editorseite (angezeigt, wenn alle Tabs geschlossen sind) zeigt eine
rotierende Auswahl von fünf Tastenkürzeln als Erinnerung; öffnen und schließen Sie
einen Tab, um einen anderen Satz zu sehen.
