---
source-hash: 55ece32671ac
---

# Aufgaben

Aufgaben sind Recherche-Arbeitspunkte. Die Ansicht **Aufgaben** listet alle
Aufgaben auf; **Aufgabe hinzufügen** öffnet einen neuen Aufgaben-Tab, und ein
Klick auf eine Aufgabe öffnet sie. Eine geschlossene Aufgabe wird durchgestrichen
angezeigt und nach offenen Aufgaben sortiert.

## Aufgabenfelder

- **Aufgabe** — der Text, erforderlich.
- **Priorität** — Niedrig, Mittel oder Hoch.
- **Status** — Offen, Wartend, In Bearbeitung oder Geschlossen.
- **Erinnerung** — ein optionaler Wert aus Datum und Uhrzeit mit einem
  Kalender-Popover und einer Schaltfläche Leeren. Ungültige Daten und Uhrzeiten
  werden abgelehnt.

Eine Aufgabe speichert kein Abschlussdatum: Das Schließen ändert nur ihren
Status. Die Erstellungszeit wird intern geführt, aber nicht im Editor angezeigt.
Eine neue Aufgabe hat eine Schaltfläche **Erstellen**; eine vorhandene Aufgabe
wird beim Arbeiten gespeichert und hat eine Schaltfläche **Löschen**.

## Verwandte Datensätze

Die Auswahl **Verknüpft mit** verknüpft eine Aufgabe mit einem oder mehreren
Datensätzen dieser Typen: Person, Familie, Ereignis, Quelle, Medien und Ort. Eine
Aufgabe kann nicht mit einer anderen Aufgabe, einem Zitat, einem Medien-Link oder
einem Archiv verknüpft werden. Lassen Sie **Verknüpft mit** für eine freistehende
Aufgabe leer.

Eine Aufgabe wird geteilt: Die Bearbeitung an beliebiger Stelle ändert denselben
Datensatz, und das Löschen eines verknüpften Datensatzes entfernt nur seine
Verknüpfung — die Aufgabe bleibt im Stammbaum. Verwenden Sie **Bestehende Aufgabe
anhängen** im Aufgaben-Abschnitt eines Datensatzes, um eine Aufgabe
wiederzuverwenden, statt eine neue zu erstellen.

## Anhänge

Eine Aufgabe selbst hat nur die Abschnitte **Notizen** und **Medien**: keine
Quellen, Kontakte oder Aufgaben. Medien und Notizen, die an die Aufgabe angehängt
sind, bleiben bei ihr, wenn sie zwischen Datensätzen geteilt wird.

## Aufgaben-Abschnitte in anderen Datensätzen

Die meisten Datensatz-Editoren haben einen Abschnitt **Aufgaben**: Person,
Familie, Fakt, Quelle, Medium und Ort. Tippen Sie in das Feld und drücken Sie
**Aufgabe hinzufügen**, um eine bereits mit diesem Datensatz verknüpfte Aufgabe zu
erstellen, oder **Bestehende Aufgabe anhängen**, um eine zu verknüpfen. Jede Zeile
kann die Aufgabe öffnen, die Verknüpfung von diesem Datensatz entfernen oder die
Aufgabe löschen. Ein Aufgaben-Editor behält seine eigene Auswahl **Verknüpft mit**,
**Notizen** und **Medien**.
