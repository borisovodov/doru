---
source-hash: fafc70f33317
---

# Ereignisse, Fakten und Daten

Personen- und Familien-Editoren teilen ihre Fakten in **Ereignisse** (Dinge, die
geschehen sind: Geburt, Tod, Heirat, …) und **Fakten** (Attribute: Beruf,
Wohnsitz, Bildung, …). Dieselbe Unterscheidung gilt im vollständigen Fakten-Tab.

## Ereignisse und Fakten

| Datensatz | Ereignisse | Fakten |
| --------- | ---------- | ------ |
| Person | Adoption, Taufe, Bar/Bat-Mizwa, Geburt, Segnung, Beerdigung, Volkszählung, Kindstaufe, Erwachsenentaufe, Konfirmation, Einäscherung, Tod, Auswanderung, Erstkommunion, Schulabschluss, Einwanderung, Einbürgerung, Ordination, Nachlassverfahren, Ruhestand, Testament | Kaste, Körperliche Beschreibung, Bildung, Nationalität, Anzahl der Kinder, Anzahl der Ehen, Beruf, Eigentum, Religion, Wohnsitz, Sozialversicherungsnummer, Titel |
| Familie | Ehenichtigkeit, Volkszählung, Scheidung, Scheidungsantrag, Verlobung, Aufgebot, Ehevertrag, Heiratserlaubnis, Heirat, Ehegütervertrag | Anzahl der Kinder, Wohnsitz |

Die Menüs **Ereignis hinzufügen** und **Fakt hinzufügen** zeigen nur die für diesen
Datensatz erlaubten Typen. Die Wahl eines Typs erstellt die Zeile sofort und
öffnet einen schnellen Inline-Editor mit dem Datum und der Beschreibung
(Ereignisse) bzw. dem Wert (Fakten). Die Zeile hat Anhang-Badges, **In neuem Tab
öffnen** und eine Entfernen-Schaltfläche. Im vollständigen Fakten-Tab setzen Sie
Ort, Adresse, Ursache, Behörde, Konfession, Adoptionsdetails und Anhänge.

## Der vollständige Fakten-Tab

- Der Typ wird als Bezeichnung angezeigt und kann nach der Erstellung nicht
  geändert werden.
- **Fand nicht statt** verneint eine Ereignisaussage (zum Beispiel `NO DEAT`). Es
  wird für Ereignistypen angeboten.
- **Wert** enthält die Beschreibung oder den Attributwert.
- **Verwandte Familie** verknüpft ein Adoptions-, Geburts- oder Taufereignis mit
  einer Familie. Ein Adoptionsereignis hat außerdem **Adoptiert von** (Vater,
  Mutter, Beide) und **Adoptionsphrase**.
- **Datum** verwendet den unten beschriebenen Datumseditor.
- **Ort** zeigt den verknüpften Ort und kann ihn öffnen, trennen, einen neuen Ort
  nach Namen erstellen oder einen vorhandenen Ort anhängen.
- **Ursache**, **Behörde** und **Konfession** sind Freitextdetails.
- **Adresse** ist die private Adresse des Fakts (siehe
  [Orte, Adressen und Kontakte](places.md)).
- **Notizen**, **Quellenangaben**, **Medien**, **Kontakte** und **Aufgaben** sind
  die Anhang-Abschnitte des Fakts.
- **Löschen** entfernt den Fakt.

## Daten

Jedes Datum verwendet einen Editor: ein Textfeld, eine Auswahlliste **Datumstyp**
und ein Kalender-Steuerelement. Die Typauswahl bietet Genau, Etwa, Vor, Nach,
Zwischen, Von…bis, Geschätzt und Berechnet. Zwischen und Von…bis zeigen Felder
für Anfang und Ende. Das Kalender-Steuerelement bietet gregorianische,
julianische, französisch-republikanische und hebräische Kalender sowie jeden
benutzerdefinierten Kalender, der aus einer GEDCOM-Datei importiert wurde; ein
Datum hat einen Kalender für seinen gesamten Wert, einschließlich beider Grenzen
eines Bereichs.

- Das Textfeld akzeptiert strukturierte numerische Daten: ein Jahr, Jahr und
  Monat, die regionale Reihenfolge Tag/Monat/Jahr des Betriebssystems oder
  ISO-Daten. Daten außerhalb des gregorianischen Kalenders verwenden die
  Monatscodes des Kalenders. Alles andere wird mit dem Hinweis **Ungültiges
  Datum** abgelehnt und der vorherige Wert bleibt erhalten.
- Für gregorianische Daten steht ein Kalender-Popover zur Verfügung; es hat
  Monats- und Jahresnavigation, **Heute** und **Leeren**. Das Textfeld eines
  nicht-gregorianischen Datums wird durch Bearbeiten seines Textes geleert.
- Freitextphrasen, Tageszeiten, doppelte Jahre und Daten vor Christus werden
  nicht gespeichert.
- Ein Datum ohne Wert und ohne gewählten Typ wird nicht gespeichert; das Leeren
  aller Teile entfernt das Datum.

## Adresse

Ein Fakt hat höchstens eine private Adresse: ein mehrzeiliges Feld **Adresse**
plus Stadt, Bundesland / Region, Postleitzahl und Land. Das Leeren aller
Adressfelder und Speichern entfernt die Adresse. Es gibt keine separate
Adressliste und keinen eigenen Tab; die Adresse einer Person ist ein
Wohnsitz-Fakt.
