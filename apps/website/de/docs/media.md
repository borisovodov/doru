---
source-hash: b3c8ed481af5
---

# Medien

Ein Mediendatensatz ist eine Bilddatei (oder ein externer Bildlink), ihr Titel und
historisches Datum sowie die Datensätze, mit denen sie verknüpft ist. Die Ansicht
**Medien** listet die gesamte Mediathek auf; klicken Sie auf einen
Mediendatensatz, um seinen Tab zu öffnen.

## Medien hinzufügen

**Medien hinzufügen** öffnet ein Menü mit zwei Möglichkeiten:

- **Vom Computer…** öffnet eine Dateiauswahl mit Mehrfachauswahl für JPEG- und
  AVIF-Bilder. JPEG-Bilder werden in AVIF umgewandelt; AVIF-Dateien bleiben wie sie
  sind. Jede Datei wird unter `media/` neben der `.doru`-Datei gespeichert. Dateien
  werden nach ihrem Inhalt benannt, sodass das Hinzufügen desselben Bildes zweimal
  eine Datei teilt. Nicht unterstützte Dateien werden übersprungen, und die App
  lehnt Dateien über 100 MB, Bilder über 100 Megapixel und animierte AVIF-Dateien
  ab.
- **Von URL** fragt nach einem direkten `http(s)`-Link zu einem JPEG- oder
  AVIF-Bild. Dóru lädt das Bild herunter und speichert es als lokale AVIF-Kopie;
  der Quelllink wird nicht am Datensatz gespeichert. Wenn der Link den Download
  nicht schafft oder kein unterstütztes Bild ist, wird ein Fehler angezeigt und
  nichts hinzugefügt.

Medien können auch direkt aus dem Abschnitt **Medien** eines Datensatzes über
dessen Steuerelement **Medien hinzufügen** hinzugefügt werden.

## Mediendatensätze

Der Medien-Tab zeigt die Vorschau, die Felder **Titel** und **Datum** sowie die
Auswahl **Verknüpft mit**. Ein Mediendatensatz kann mit einer oder mehreren
Personen, Familien, Ereignissen, Quellen, Orten oder Aufgaben verknüpft werden.
**Notizen**, **Quellenangaben** und **Aufgaben** hängen Datensätze an das Medium
selbst an. Medien haben keinen Kontakt-Abschnitt.

**Medien löschen** fragt nach einer Bestätigung und entfernt den Datensatz sowie,
wenn kein anderer Datensatz ihn mehr referenziert, seine lokale Dateikopie. Das
Löschen der Dateikopie lässt sich nicht rückgängig machen, auch wenn Rückgängig
den Datenbankdatensatz wiederherstellt. Eine externe Medienreferenz ohne lokale
Datei (zum Beispiel ein fehlgeschlagener Remote-Download aus einer importierten
GEDCOM-Datei) zeigt ein Platzhalterbild.

## Hauptfoto und Links

Im Abschnitt **Medien** eines Datensatzes zeigen Kacheln die verknüpften Bilder:

- Der Stern **Als Hauptfoto festlegen** wählt das Hauptfoto des Datensatzes, das
  dann auf der Karte oder im Kopfbereich angezeigt wird. Das erste sichtbare
  verknüpfte lokale Bild wird verwendet, wenn kein primärer Link gesetzt ist.
- **Medium öffnen** öffnet den Medien-Tab.
- **Von diesem Datensatz lösen** entfernt nur diesen Link, einschließlich des
  letzten; der Mediendatensatz bleibt in der Mediathek.
- **Medien löschen** entfernt den Mediendatensatz und seine nicht referenzierte
  Dateikopie.
- **Bestehendes Medium anhängen** verknüpft einen vorhandenen Mediendatensatz mit
  diesem Datensatz.

Das Löschen eines Zieldatensatzes entfernt nur seine Links, sodass Medien ohne
Verknüpfungen bleiben können und weiterhin in der Ansicht Medien aufgeführt werden.
In einer importierten GEDCOM-Datei wird ein `OBJE`-Datensatz mit mehreren Dateien
zu einer Medienkarte pro Datei; alternative `TRAN`-Formate werden nicht importiert.
