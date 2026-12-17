---
source-hash: 66a1214447fe
---

# Familien

Eine Familie (eine Partnerschaft) verbindet bis zu zwei Partner und ihre Kinder.
Familien wachsen aus der Leinwand: **Verwandten hinzufügen** auf einer Karte
erstellt ein Kind, einen Ehepartner, ein Elternteil oder ein Geschwister in einer
Familie, und **Zur Familie hinzufügen** auf einer Familienlinie fügt ein Kind oder
den fehlenden Ehepartner hinzu.

## Eine Familie öffnen

Die Ansicht **Familien** listet jede Familie mit ihrer Bezeichnung, der
Kinderanzahl und, falls vorhanden, dem Datum eines Heiratsereignisses auf. Klicken
Sie dort auf eine Familie oder auf ihre Linie auf der Leinwand und wählen Sie
**Familie bearbeiten**, um den Tab des Familien-Editors zu öffnen. Der Tabtitel
besteht aus den Namen der Partner, verbunden mit `&`, oder aus dem Namen des
ersten Kindes, wenn die Familie keine Partner hat.

## Partner

Der Partner-Abschnitt heißt **Partner**, **Ehemann**, **Ehefrau** oder **Ehemann
und Ehefrau**, je nach Geschlecht der aktuellen Partner. Verwenden Sie **Person
wählen** und **Partner hinzufügen** (oder **Ehemann hinzufügen** / **Ehefrau
hinzufügen**), um eine vorhandene Person hinzuzufügen; eine Familie kann höchstens
zwei Partner haben. Bestehende Mitglieder werden nicht erneut angeboten. Entfernen
Sie einen Partner mit der Entfernen-Schaltfläche in seiner Zeile. Familien-Editoren
verknüpfen nur vorhandene Personen — erstellen Sie neue Personen auf der Leinwand.

## Kinder

Der Abschnitt **Kinder** listet die Kinder auf. Verwenden Sie **Person wählen**
und **Kind hinzufügen**, um eine vorhandene Person hinzuzufügen. Jedes Kind hat
für jeden Elternteil eine Beziehungsart — **Geburt**, **Adoption**, **Pflege**
oder **Stiefkind** — mit Bezeichnungen, die dem Geschlecht der Eltern folgen:
Vater und Mutter bei einem gemischtgeschlechtlichen Paar oder einem einzelnen
Elternteil, bzw. Elternteil 1 und Elternteil 2 / der Name des Elternteils bei
gleichgeschlechtlichen Familien und Familien mit unbekanntem Geschlecht. Entfernen
Sie ein Kind mit der Entfernen-Schaltfläche in seiner Zeile.

## Ereignisse und Fakten

Jede Familie hat eigene Abschnitte **Ereignisse** und **Fakten**. Zu den
Familienereignissen gehören Heirat, Scheidung, Verlobung und ähnliche Ereignisse;
zu den Familienfakten gehören Anzahl der Kinder und Wohnsitz. Sie verwenden
denselben schnellen Editor und denselben vollständigen Fakten-Tab wie Ereignisse
und Fakten einer Person — siehe [Ereignisse, Fakten und Daten](events-dates.md).

## Quellen, Notizen, Medien und Aufgaben

Der Familien-Editor hat die Abschnitte **Quellenangaben**, **Notizen**, **Medien**
und **Aufgaben**. Eine Familie hat keinen Kontakt-Abschnitt. **Familie löschen**
entfernt die Familie, ihre Ereignisse und ihre Anhänge als einen rückgängig
machbaren Schritt; das Löschen einer Familie entfernt die Adoptionsmarkierungen und
Ereignis-Familien-Verknüpfungen an überlebenden Fakten und stellt sie beim
Rückgängigmachen wieder her.

## Reihenfolge

Partner, Kinder und die Familien einer Person werden in einer abgeleiteten
Reihenfolge angezeigt — die Reihenfolge wird nicht gespeichert, lässt sich nicht
ziehen und kann sich ändern, wenn sich Namen, Daten oder Geschlechter ändern:

- Partner sortieren nach Geschlecht, Geburtsdatum, Name und Id.
- Kinder sortieren nach Geburtsdatum, dann ersatzweise nach Taufe, dann nach Name
  und Id.
- Die Partnerschaften einer Person sortieren nach dem frühesten datierten
  positiven Familienereignis (ein datiertes Heiratsereignis zuerst), dann nach
  Erstellungszeit und Id. Herkunftsfamilien sortieren zuerst nach Beziehungsart
  (Geburt, Adoption, Pflege, Stiefkind), dann nach derselben
  Partnerschaftsregel.
