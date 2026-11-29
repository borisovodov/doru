---
source-hash: 7687863e47b7
---

# Arbeiten mit dem Stammbaum

Der Stammbaum öffnet sich als interaktive Leinwand. Alles Folgende geschieht auf
der Leinwand selbst; die Personenliste befindet sich in der Ansicht **Personen**
der linken Aktivitätsleiste.

## Navigation

- **Schwenken** durch Ziehen des Hintergrunds, **Zoomen** mit dem Mausrad oder
  Trackpad; die Zoom-Schaltflächen befinden sich in der Ecke der Leinwand.
- **Neu zentrieren** auf eine Person durch Doppelklick auf ihre Karte. Die Schaltflächen Zurück/Vorwärts im Fenster führen zu vorherigen Tabs und Baumpositionen zurück.
- **Vorfahren und Nachkommen** werden immer zusammen angezeigt: Eltern und Großeltern über
  dem Fokus, Kinder darunter.
- **Suche**: Geben Sie einen Namen in das Suchfeld der Symbolleiste ein und
  wählen Sie ein Ergebnis, um zu dieser Person zu springen.

## Karten

Jede Karte zeigt einen Avatar mit Initialen, den Namen, die Lebensjahre (mit †
für Verstorbene) und kleine Badges, die die Anzahl von Notizen, Quellen und
Medien anzeigen. Der linke Rand markiert in Vorfahrendiagrammen die väterliche
(blaue) und mütterliche (rosa) Linie; der Akzentrahmen markiert die Fokusperson.

## Bearbeiten

Wählen Sie eine Karte aus, um die Aktionsleiste einzublenden:

- **Kind / Ehepartner / Elternteil hinzufügen** — neben der Person erscheint eine
  neue leere Karte; geben Sie den Namen direkt in der Karte ein und bestätigen Sie
  mit dem Häkchen (das Kreuz verwirft sie).
- **Bearbeiten** — öffnet den vollständigen Personen-Editor als Tab: Namen,
  Geschlecht, Geburts-/Sterbedaten mit einer Qualitätsmarkierung (*Genaue /
  Ungefähr / Vor / Nach*) und einer Freitextform (z. B. ein Kalenderdatum
  „23 Nivôse“, das sich nicht in den gregorianischen Kalender übertragen lässt), Familien,
  Ereignisse, Quellen, Notizen und Medien.
- **Löschen** — entfernt die Person aus dem Stammbaum und allen Familien.

Ein neuer (leerer) Stammbaum zeigt eine leere Karte: Klicken Sie darauf, geben Sie
den Namen ein, bestätigen Sie mit dem Häkchen, und die erste Person erscheint auf
der Leinwand. Danach wächst der Stammbaum aus den Karten selbst.

## Familien

Fügen Sie im vollständigen Personen-Editor Eltern, einen Partner oder Kinder
hinzu. Geben Sie einen Namen ein, um eine vorhandene Person auszuwählen; Chips
zeigen die Mitglieder jeder Familie. Eine Person aus einer Familie zu entfernen
oder eine Familie zu löschen ist ein Klick.

## Quellen und Notizen

- **Quellenangaben**: Hängen Sie eine Quelle an eine Person an (mit Titel und Autor) oder verwenden Sie eine vorhandene Quelle. Jede Verknüpfung ist ein Zitat mit eigener Seite, Qualität und eigenem Text; bearbeiten oder entfernen Sie es in der Liste.
- **Notizen**: Freie Forschungsnotizen, die an eine Person angehängt werden. Jede Notiz gehört zu genau einem Datensatz: Fügen Sie sie im Abschnitt Notizen dieses Datensatzes hinzu, bearbeiten oder löschen Sie sie dort. Eine geteilte Notiz aus einer importierten GEDCOM-Datei wird für jeden Datensatz kopiert, der darauf verweist.

## Adressen

Die Ansicht **Quellen** hat einen Abschnitt **Adressen**. Verwenden Sie ihn, um
eigenständige Adressen zu erstellen, zu bearbeiten und zu löschen. Adressen, die
von Fakten, Archiven oder Einsendern verwendet werden, zeigen ihre
Verwendungszahl; beim Löschen wird eine Adresse von diesen Datensätzen gelöst. Die
Adressauswahl eines Fakts bietet außerdem die Aktionen **Neue Adresse** und
**Adresse bearbeiten**, um eine Adresse direkt zu bearbeiten.

## Aufgaben

Aufgaben haben ein Erstellungsdatum und ein Erinnerungsdatum. Das Schließen einer Aufgabe ändert nur ihren Status; ein separates Abschlussdatum wird nicht gespeichert. Die meisten Editoren haben einen Abschnitt **Aufgaben**: Fügen Sie dort eine Aufgabe hinzu, wird sie automatisch mit diesem Datensatz verknüpft. Ausnahmen sind der Aufgaben- und der Einsender-Editor: Eine Aufgabenkarte behält Notizen und Medien, eine Einsenderkarte hat keinen Aufgaben-Abschnitt, und eine Medienverknüpfung ist kein Ziel für Aufgaben. Fakten und Namen tragen ihren eigenen Abschnitt Aufgaben in ihrem Anhängebereich. Ein Zitat hat nur Notizen; evidenzbezogene Aufgaben gehören daher an seine Quelle. **Verknüpft mit** verbindet eine Aufgabe mit einem oder mehreren Datensätzen im Stammbaum — einer Person, Familie, einem Ereignis, Namen, einer Quelle, einem Medium, einem Ort, einem Archiv, einer Adresse oder einem Werk, aber nicht mit einer anderen Aufgabe, einem Einsender, einem Zitat oder einer Medienverknüpfung; lassen Sie es leer für eine freistehende Aufgabe. Eine Aufgabe ist geteilt: Eine Bearbeitung an beliebiger Stelle aktualisiert denselben Datensatz, und das Löschen eines verknüpften Datensatzes lässt die Aufgabe bestehen. Verwenden Sie **Bestehende Aufgabe anhängen**, um eine geteilte Aufgabe wiederzuverwenden, statt eine neue zu erstellen.

Werke, Adressen, Assoziationen und Partner-/Kind-Verknüpfungen von Familien haben dieselben Abschnitte Notizen, Quellen und Aufgaben wie die Tabs der Hauptentität. Kontakte gehören zu der Person, dem Fakt, dem Archiv oder dem Einsender, den sie beschreiben, nicht zu einer Adresse. Aufgaben behalten Notizen und Medien, haben aber keine Quellen, Kontakte, Beiträger oder Aufgaben. Eine Medienverknüpfung ist kein Anhängeziel. Beiträger sind nur auf Personen- und Familienkarten verfügbar.

## Medien

Fotos sind gewöhnliche Dateien im Ordner `media/` neben dem Projekt. Fügen Sie sie von einer Person, Familie, Quelle, einem Ort, Archiv, Einsender, Werk, einer Aufgabe oder Adresse hinzu; der Abschnitt **Verknüpft mit** des Medien-Tabs verwaltet die Datensätze, mit denen dieses Medium verknüpft ist. Jede Medienkarte enthält genau eine Datei. Klicken Sie auf eine Vorschau, um den Medien-Tab zu öffnen, in dem Sie den Titel und das Datum bearbeiten können. Verwenden Sie den Stern im Abschnitt Medien einer Zielkarte, um ihr Hauptfoto zu wählen.

Ein Mediendatensatz kann mit mehreren Zielen oder keinem verknüpft werden. **Von diesem Datensatz lösen** entfernt eine Verknüpfung und ist für jede Verknüpfung verfügbar, auch für die letzte; das Medium bleibt in der Bibliothek. **Medien löschen** entfernt den Datensatz und seine Dateikopie. Das Löschen eines Ziel-Datensatzes entfernt nur seine Verknüpfungen, sodass ein Mediendatensatz ohne Verknüpfungen bestehen bleiben kann. Ein aus einem GEDCOM-`OBJE` mit mehreren Dateien importiertes Medium wird zu einer Karte pro Datei; alternative `TRAN`-Formate werden nicht importiert.

## Reihenfolge

Listen, deren Reihenfolge wichtig ist — Namen, Familienpartner und -kinder,
Ortsnamen, Adresszeilen und Teilnehmer von Fakten — haben
Auf-/Ab-Steuerelemente. Die Reihenfolge wird als Zeilenposition gespeichert.
