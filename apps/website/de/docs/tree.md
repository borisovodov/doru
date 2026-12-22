---
source-hash: 5842427b76e7
---

# Stammbaum-Leinwand

Der Stammbaum öffnet sich als interaktive Leinwand im Tab **Stammbaum**. Die
linke Aktivitätsleiste enthält die Listen der Datensätze; die Leinwand zeigt die
Verwandten der Person im Fokus um sie herum.

## Bewegung auf der Leinwand

- **Schwenken** durch Ziehen des Hintergrunds oder Scrollen mit dem Mausrad bzw.
  einer Zwei-Finger-Geste auf dem Trackpad. **Zoomen** mit `Ctrl`+Scrollen
  (`Cmd`+Scrollen unter macOS) oder einer Pinch-Geste. Die drei Schaltflächen in
  der linken unteren Ecke verkleinern, vergrößern und **passen an den Bildschirm
  an**.
- **Neu fokussieren** auf eine Person durch Doppelklick auf ihre Karte oder
  über die Aktion **Auf Person fokussieren** in der Karten-Werkzeugleiste oder
  im Kopfbereich des Personen-Editors. Die Ansicht **Personen** öffnet nur den
  Tab mit dem Personen-Editor.
- **Zurück** und **Vorwärts** in der Titelleiste kehren zu vorherigen Tabs und
  Stammbaumpositionen zurück.

## Was das Diagramm zeigt

- **Vorfahren und Nachkommen** werden zusammen angezeigt: vier Generationen über
  dem Fokus und vier darunter.
- **Geschwister und Ehepartner** jeder direkten Person erscheinen neben ihrer
  Karte, eine Ebene tief. Liegen weitere Verwandte außerhalb des Diagramms,
  zeigt ein kurzer Pfeil am Kartenrand ihre Richtung an: nach oben für
  verborgene Eltern, nach unten für verborgene Kinder und zur Seite für
  verborgene Geschwister oder Ehepartner. Der Pfeil ist nur ein Hinweis und
  öffnet nichts.
- Eine Person mit mehreren Partnerschaften oder mehreren Herkunftsfamilien
  erscheint mit getrennten Familienlinien; jede Partnerschaft und jede
  Herkunftsfamilie wird ausdrücklich gezeichnet.
- Ein Klick auf einen leeren Teil der Leinwand hebt die Auswahl auf. Karten
  werden automatisch angeordnet und lassen sich nicht ziehen; es gibt keine
  Einstellung zum Einklappen/Ausklappen.

## Karten

Jede Karte zeigt das Hauptfoto der Person (oder einen Avatar mit Initialen, wenn
kein Foto vorhanden ist), ihren Namen, die Lebensjahre (mit `†`, wenn die Person
verstorben ist) und kleine Badges, die Notizen, zitierte Quellen und Medien
zählen. Der linke Rand markiert die väterliche Linie in Blau und die mütterliche
Linie in Rosa. Der Akzentrahmen markiert die ausgewählte Karte und die Person im
Fokus.

## Verwandte hinzufügen

Wählen Sie eine Karte aus, um ihre Werkzeugleiste einzublenden:

- **Verwandten hinzufügen** öffnet ein Menü mit **Kind**, **Ehepartner**,
  **Elternteil** und **Geschwister**. Neben der Person erscheint eine neue
  Entwurfskarte; geben Sie Vorname und Nachname ein, wählen Sie bei Bedarf
  Weiblich oder Männlich und bestätigen Sie mit dem Häkchen. Das Kreuz verwirft
  den Entwurf. **Ehepartner** erstellt immer eine neue Familie. Wenn mehrere
  Familien zu einem Kind, Elternteil oder Geschwister passen, zeigt das Menü ein
  Untermenü mit der konkreten Familie sowie, wo es zutrifft, eine Option für eine
  neue Familie.
- **Bearbeiten** öffnet den vollständigen Personen-Editor als Tab.
- **Auf Person fokussieren** stellt diese Person in den Mittelpunkt des
  Stammbaums. Dieselbe Aktion gibt es im Kopfbereich des Personen-Editors, wo
  sie auch zum Tab **Stammbaum** wechselt.
- Das Löschen einer Person erfolgt im Personen-Editor, nicht auf der Leinwand.

Ein neuer (leerer) Stammbaum zeigt eine Entwurfskarte mit der Beschriftung
**Erste Person hinzufügen**. Klicken Sie darauf (oder drücken Sie `Enter` oder
`Space`), um dasselbe kleine Formular zu öffnen; das Speichern legt die erste
Person an.

Wenn ein Speichern fehlschlägt, zeigt die Leinwand unten rechts einen Hinweis.
Wenn eine Änderung gespeichert wurde, die Ansicht aber nicht aktualisiert werden
konnte, bietet der Hinweis **Erneut versuchen** an.

## Familienlinien

Klicken Sie auf eine Familienlinie, um sie auszuwählen. Ihre Werkzeugleiste
bietet **Zur Familie hinzufügen** und **Familie bearbeiten**:

- **Zur Familie hinzufügen** fügt ein Kind hinzu, wenn die Familie mindestens
  einen Partner hat, und fügt den fehlenden Ehepartner hinzu, wenn die Familie
  einen Partner und mindestens ein Kind hat.
- **Familie bearbeiten** öffnet den Tab des Familien-Editors. Eine Familie ohne
  Partner zeigt nur **Familie bearbeiten**.

Siehe [Familien](families.md) für den Familien-Editor.

## Tastatur

Karten sind per Tastatur fokussierbar. `Enter` oder `Space` wählt eine
fokussierte Karte aus, `Escape` hebt die Auswahl auf, und ein Doppelklick mit dem
Zeiger fokussiert eine Karte erneut. Familienlinien sind fokussierbare
Schaltflächen mit eigener Aktivierung über `Enter`/`Space`. In einer Entwurfskarte
startet `Enter` oder `Space` die Bearbeitung und `Escape` bricht sie ab. Delete und
Backspace sind auf der Leinwand nicht belegt.
