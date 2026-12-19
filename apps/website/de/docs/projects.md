---
source-hash: 6e3a6d3766eb
---

# Projekte, Fenster und Links

## Die Projektdatei

Ein Projekt ist eine einzelne `.doru`-Datei: eine SQLite-Datenbank. Fotos und
Scans sind gewöhnliche Dateien in einem `media/`-Ordner daneben, der bei Bedarf
angelegt wird. Der Name der Datei ist der Name des Projekts; Verschieben oder
Umbenennen der Datei verschiebt oder benennt das Projekt um. Es gibt einen
Stammbaum pro Projektdatei.

**Neues Projekt erstellen…** fragt nach einem Ort und einem Namen (Standard `Family Tree.doru`) und erstellt dort ein frisches, leeres Projekt. Vorhandene Dateien werden nie ersetzt: Ist der gewählte Name bereits vergeben, bittet Dóru um einen anderen Namen und lässt die vorhandene Datei unberührt. **Projekt öffnen…** öffnet eine vorhandene `.doru`-Datei. Das Öffnen eines Projekts, das bereits in einem Fenster geöffnet ist, fokussiert dieses Fenster, statt eine zweite Kopie zu öffnen. Zum Erstellen und Speichern eines Projekts wird ein Dateisystem mit Unterstützung für harte Links benötigt, etwa ein lokales NTFS-, APFS- oder ext4-Laufwerk; andernfalls bittet Dóru Sie, einen anderen Ordner zu wählen.

Die Startseite listet bis zu zehn zuletzt verwendete Projekte auf, das neueste
zuerst. Entfernen Sie einen Eintrag mit seiner Schaltfläche **Aus „Zuletzt
verwendet“ entfernen**.

## Speichern

Für ein gespeichertes Projekt gibt es keine Speichern-Schaltfläche, weil jede
Änderung beim Arbeiten gespeichert wird:

- Das Hinzufügen, Bearbeiten und Löschen von Datensätzen und Anhängen wird sofort
  angewendet.
- Bestehende Editoren speichern, wenn ein Feld den Fokus verliert. Das Verlassen
  des Tabs oder das Schließen des Fensters schreibt ausstehende Änderungen zuerst
  weg; wenn ein Speichern fehlschlägt, bleibt der Tab oder das Fenster offen, und
  Sie können es erneut versuchen.
- Neue Personen, Quellen, Orte, Archive und Aufgaben werden erst geschrieben, wenn
  Sie **Erstellen** drücken. Ein neuer Datensatz ohne erforderlichen Wert wird mit
  einem Fehler angezeigt und verworfen, wenn Sie ihn schließen, ohne ihn zu
  korrigieren.
- Viele Aktionen können mit **Rückgängig** rückgängig gemacht werden; siehe
  [Tastenkürzel](shortcuts.md).

**Speichern** (`⌘S`, `Ctrl+S` oder die Schaltfläche in der Titelleiste) wird nur für ein Projekt verwendet, das durch Öffnen einer GEDCOM-Datei begonnen wurde. Dieses Projekt lebt an einem temporären Ort mit einer Markierung `•` im Titel, bis Sie es speichern: Der Speichern-Dialog fragt nach einem neuen `.doru`-Ort, verschiebt das Projekt und seine Medien dorthin, und von da an speichert das Projekt sich automatisch wie jedes andere. Vorhandene Dateien werden nicht ersetzt; wählen Sie einen anderen Namen, wenn der Ort bereits belegt ist.

## Fenster

Jedes Projekt öffnet sich in seinem eigenen Fenster. **Neues Fenster** (`⌘⇧N`,
`Ctrl+Shift+N`) öffnet eine weitere Startseite, ohne das aktuelle Projekt zu
schließen. Das Schließen des letzten Projektfensters unter macOS lässt die App
weiterlaufen; das erneute Öffnen von Dóru zeigt die Startseite.

Offene Projektfenster werden beim nächsten Start wiederhergestellt. Die Liste
öffnet nur die Fenster der Projekte — das Tab-Layout wird nicht wiederhergestellt.
Unter macOS stellt Dóru den Zugriff auf zuletzt verwendete Projektdateien über
security-scoped Bookmarks neu aus, sodass zuletzt verwendete Projekte auch in
Sandbox-Builds zuverlässig erneut geöffnet werden.

## Dateien und Links

- **Dateizuordnungen.** Das Öffnen einer `.doru`-Datei aus dem Dateimanager
  startet Dóru (oder fokussiert das laufende Fenster) und öffnet das Projekt.
  `.ged`- und `.gdz`-Dateien öffnen sich genauso und starten einen Import (siehe
  unten). Unter Windows, das mit Scoop installiert wurde, sind Dateizuordnungen
  optional: Importieren Sie einmalig die Datei `install-associations.reg` aus dem
  Scoop-App-Ordner, um sie zu registrieren.
- **`doru://`-Links.** Die App registriert das URL-Schema `doru://`, sodass ein
  Link `doru://open?path=…` das Projekt öffnet — oder eine `.ged`/`.gdz`-Datei
  importiert —, auch wenn die App noch nicht läuft.

Für `doru://`-Links:

- Der Pfad muss ein **absoluter Pfad** und **URL-kodiert** sein (`%20` für
  Leerzeichen usw.), zum Beispiel
  `doru://open?path=%2FUsers%2Fyou%2FFamily.doru`.
- Wenn die App nicht läuft, startet der Link sie und öffnet das Projekt sofort.
  Wenn die App bereits läuft, öffnet sich das Projekt in der laufenden Instanz —
  eine zweite Instanz wird niemals gestartet, und ein bereits geöffnetes
  Projektfenster erhält den Fokus.
- Links funktionieren nur für Dateitypen, die die App direkt öffnet:
  `.doru`-Projekte und `.ged`/`.gdz`-GEDCOM-Dateien.

Unter macOS sendet `open "doru://open?path=…"` den Link aus dem Terminal oder aus
anderen Apps; unter Linux erledigt `xdg-open` dasselbe.

## GEDCOM-Dateien öffnen

Dóru importiert GEDCOM-5.x- und -7.0-Dateien (`.ged`) und GEDZIP-Archive (`.gdz`),
wenn Sie sie aus dem Dateimanager öffnen, auf der Kommandozeile übergeben oder
über einen `doru://`-Link öffnen. Der Import erstellt ein neues, noch nicht
gespeichertes Projekt, benannt nach der importierten Datei; sein Fenster zeigt die
Markierung `•` und die Schaltfläche **Speichern**. Speichern Sie es wie oben
beschrieben als `.doru`.

Der Import ist eine Abbildung in Dórus eigenes Modell, keine Bit-für-Bit-Kopie:
Felder und Herstellerdaten, die Dóru nicht modelliert, werden übersprungen. Medien
in einem GEDZIP-Archiv, lokale Dateien neben der `.ged`-Datei (im selben Ordner)
und einfache `http(s)`-URLs werden in den `media/`-Ordner des Projekts kopiert
oder heruntergeladen, wenn es JPEG- oder AVIF-Bilder sind. Nicht unterstützte
Dateien werden protokolliert und übersprungen; ein fehlgeschlagener Remote-Download
bleibt als externe Medienreferenz mit einem Platzhalterbild bestehen.
