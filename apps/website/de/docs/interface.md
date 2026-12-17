---
source-hash: edfd6a52d6b0
---

# Das App-Fenster

Ein Dóru-Fenster ist eine Arbeitsfläche: ein Projekt, eine linke Aktivitätsleiste
mit Seitenleiste, ein Editorbereich mit Tabs und das Agent-Chat-Panel rechts.

## Titelleiste und Menüs

- Die Titelleiste zeigt den Projektnamen (den Namen der `.doru`-Datei ohne
  Erweiterung). Ein noch nicht gespeichertes importiertes Projekt zeigt den Namen
  der importierten Datei mit einer Markierung `•`.
- **Zurück** und **Vorwärts** bewegen sich durch den Navigationsverlauf des
  Fensters.
- **Speichern** erscheint nur für ein noch nicht gespeichertes importiertes
  Projekt.
- **Chat mit dem KI-Agenten umschalten** zeigt das Chat-Panel an oder blendet es
  aus.
- Unter macOS hat die App eine native Menüleiste. Unter Linux und Windows liegen
  dieselben Befehle **Datei**, **Bearbeiten** und **Ansicht** hinter der
  Schaltfläche **Menü** in der Titelleiste.

## Aktivitätsleiste und Seitenleiste

Die linke Leiste enthält die Ansichten. Ein Klick auf eine Ansicht öffnet sie;
die Seitenleiste neben der Leiste listet die Datensätze für diese Ansicht auf.

- **Stammbaum** — die Stammbaum-Leinwand. Sie füllt den Editorbereich, daher ist
  die Seitenleiste ausgeblendet, solange sie aktiv ist.
- **Personen** — alle Personen; öffnet einen Tab mit dem Personen-Editor.
- **Familien** — alle Familien; öffnet einen Tab mit dem Familien-Editor.
- **Orte** — alle Orte; öffnet einen Tab mit dem Orts-Editor.
- **Aufgaben** — alle Aufgaben; öffnet einen Tab mit dem Aufgaben-Editor.
- **Quellen** — wechselt zwischen den Segmenten **Quellen** und **Archive**; öffnet
  einen Tab mit dem Quellen- oder Archiv-Editor.
- **Medien** — die Mediathek; öffnet einen Tab mit dem Medien-Editor.
- **Einstellungen** — das Zahnrad unten öffnet den Einstellungen-Tab.

Die Seitenleiste und das Agent-Chat-Panel lassen sich durch Ziehen des
Trenners zwischen den Panels in der Größe ändern.

## Tabs

Alles, was keine Seitenleisten-Ansicht ist, öffnet sich als Tab im Editorbereich:
Personen-, Familien-, Fakten-, Quellen-, Orts-, Archiv-, Aufgaben- und
Medien-Editoren sowie **Stammbaum**, **Einstellungen** und
**Drittanbieter-Hinweise**. Tabs bleiben beim Wechseln zwischen ihnen erhalten.
Schließen Sie einen Tab über seine Schließen-Schaltfläche, per Mittelklick oder
mit `⌘W` / `Ctrl+W`; ziehen Sie Tabs, um ihre Reihenfolge zu ändern. Der Wechsel
von Tabs wird im Navigationsverlauf des Fensters aufgezeichnet, sodass **Zurück**
und **Vorwärts** zu zuvor besuchten Tabs zurückkehren.

Wenn alle Tabs geschlossen sind, zeigt der Editorbereich eine rotierende Auswahl
von Tastenkürzeln. Die Startseite (Neues Projekt erstellen, Projekt öffnen und
die Liste der zuletzt verwendeten Projekte) wird in einem Fenster ohne Projekt
angezeigt.

## Navigationsverlauf

Jeder Ort, den Sie besuchen — der aktive Tab sowie beim Stammbaum-Tab die Person
im Fokus — wird in einem Verlauf auf Fensterebene aufgezeichnet. Die
Schaltflächen Zurück und Vorwärts in der Titelleiste, ihre Tastenkürzel und der
Doppelklick auf eine Stammbaumkarte zum erneuten Fokussieren verwenden alle
denselben Verlauf. Der Wechsel von Tabs und das Fokussieren einer Person fügen
Einträge hinzu; ein geschlossener Tab wird beim Zurücknavigieren übersprungen.

## Sprache und Datumsangaben

Die Oberflächensprache folgt dem Betriebssystem; eine Spracheinstellung in der App
gibt es nicht. Dóru wird mit 17 Sprachen ausgeliefert. Regionale Vorlieben für
die numerische Datumsreihenfolge und das Trennzeichen stammen ebenfalls aus der
Systemlocale, auch wenn die Oberfläche auf Englisch ist.

## Einstellungen

Der Tab **Einstellungen** hat vier Abschnitte: **KI-Anbieter**, **Design**,
**Diagnose** und **Über**. Siehe [Einstellungen](settings.md).
